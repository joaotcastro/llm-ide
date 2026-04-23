import json
import logging
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from models.schemas import ChatRequest, ContextMode
from services.router import route_request
from services.compression import compress_messages, count_tokens
from services.summarizer import maybe_summarize
from services.rag import retrieve, retrieve_from_folders
from services.llm_client import stream_kimi, stream_ollama
from services.state_rewriter import (
    update_state, build_state_messages, empty_state
)

router = APIRouter()
logger = logging.getLogger(__name__)

# In-memory state store: conversation_id → {state, backup_history}
_state_store: dict = {}


def normalize_messages(messages) -> list:
    return [
        {"role": m.role, "content": m.content}
        if hasattr(m, "role") else m
        for m in messages
    ]


def detect_iterative_mode(messages: list) -> bool:
    """Auto-detect task-oriented conversations where state mode helps most."""
    build_keywords = [
        "cria", "crea", "build", "adiciona", "add", "refatora", "refactor",
        "implementa", "implement", "atualiza", "update", "corrige", "fix",
        "muda", "change", "remove", "apaga", "escreve", "write",
        "melhora", "improve", "optimiza", "optimize"
    ]
    user_texts = [
        (m["content"] if isinstance(m, dict) else m.content).lower()
        for m in messages
        if (m["role"] if isinstance(m, dict) else m.role) == "user"
    ]
    combined = " ".join(user_texts)

    has_code = "```" in combined or any(ext in combined for ext in [".py", ".js", ".ts", ".go", ".rs"])
    has_build = any(kw in combined for kw in build_keywords)
    is_long_enough = len(user_texts) >= 3  # activate after 3 user turns

    return (has_code or has_build) and is_long_enough


async def build_append_messages(req: ChatRequest, messages: list) -> tuple[list, dict]:
    """Classic append mode with RAG + summarization + LLMLingua."""
    stats = {
        "tokens_before": sum(count_tokens(m["content"]) for m in messages),
        "tokens_after": 0,
        "compression_ratio": 1.0,
        "summarized": False,
        "rag_chunks": 0,
        "context_mode": "append"
    }

    last_user = next(
        (m["content"] for m in reversed(messages) if m["role"] == "user"), ""
    )

    rag_chunks = []
    if req.document_ids:
        rag_chunks += retrieve(last_user, doc_ids=req.document_ids, top_k=4)
    if req.folder_paths:
        rag_chunks += retrieve_from_folders(last_user, top_k=4)

    if rag_chunks:
        context_text = "\n\n---\n\n".join(rag_chunks)
        messages = [{"role": "system", "content": f"Contexto RAG:\n\n{context_text}"}] + messages
        stats["rag_chunks"] = len(rag_chunks)

    if req.summarization_enabled:
        messages, was_summarized = await maybe_summarize(messages)
        stats["summarized"] = was_summarized

    if req.compression_enabled:
        messages, comp_stats = compress_messages(messages)
        stats["tokens_after"] = comp_stats["compressed_tokens"]
        stats["compression_ratio"] = comp_stats["ratio"]
    else:
        stats["tokens_after"] = sum(count_tokens(m["content"]) for m in messages)

    return messages, stats


async def build_state_request(req: ChatRequest, messages: list,
                               provider: str) -> tuple[list, dict, dict]:
    """State mode: inject compact state + last 4 msgs only."""
    conv_id = req.conversation_id or "default"
    store = _state_store.get(conv_id, {"state": empty_state(), "backup": []})
    current_state = req.current_state or store["state"]

    last_user = next(
        (m["content"] for m in reversed(messages) if m["role"] == "user"), ""
    )

    non_system = [m for m in messages if m["role"] != "system"]
    history_without_last = non_system[:-1] if (non_system and non_system[-1]["role"] == "user") else non_system

    final_messages = build_state_messages(current_state, history_without_last, last_user)

    tokens_before = sum(count_tokens(m["content"]) for m in messages)
    tokens_after = sum(count_tokens(m["content"]) for m in final_messages)

    stats = {
        "tokens_before": tokens_before,
        "tokens_after": tokens_after,
        "compression_ratio": tokens_after / tokens_before if tokens_before > 0 else 1.0,
        "summarized": False,
        "rag_chunks": 0,
        "context_mode": "state",
        "state_active": True
    }

    return final_messages, stats, current_state


@router.post("/stream")
async def chat_stream(req: ChatRequest):
    messages = normalize_messages(req.messages)
    conv_id = req.conversation_id or "default"

    provider, model, reason = route_request(messages, req.provider.value)
    logger.info(f"Routing to {provider}/{model}: {reason}")

    # Resolve effective mode
    effective_mode = req.context_mode
    if effective_mode == ContextMode.AUTO:
        use_state = detect_iterative_mode(messages)
        effective_mode = ContextMode.STATE if use_state else ContextMode.APPEND
        logger.info(f"Auto → {effective_mode.value}")

    current_state = req.current_state or empty_state()

    if effective_mode == ContextMode.STATE:
        final_messages, stats, current_state = await build_state_request(req, messages, provider)
    else:
        final_messages, stats = await build_append_messages(req, messages)

    meta = {
        "type": "meta",
        "provider": provider,
        "model": model,
        "routing_reason": reason,
        "effective_mode": effective_mode.value,
        **stats
    }

    assistant_parts = []

    async def event_stream():
        yield f"data: {json.dumps(meta)}\n\n"

        try:
            if provider == "kimi":
                async for token in stream_kimi(final_messages, model):
                    assistant_parts.append(token)
                    yield f"data: {json.dumps({'type': 'token', 'content': token})}\n\n"
            else:
                async for token in stream_ollama(final_messages, model):
                    assistant_parts.append(token)
                    yield f"data: {json.dumps({'type': 'token', 'content': token})}\n\n"
        except Exception as e:
            logger.error(f"Stream error: {e}")
            yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"
            return

        # Post-stream: update state and save backup
        if effective_mode == ContextMode.STATE:
            full_response = "".join(assistant_parts)
            last_user = next(
                (m["content"] for m in reversed(messages) if m["role"] == "user"), ""
            )
            new_state = await update_state(current_state, last_user, full_response, provider)

            store = _state_store.get(conv_id, {"state": empty_state(), "backup": []})
            store["state"] = new_state
            store["backup"] = messages + [{"role": "assistant", "content": full_response}]
            _state_store[conv_id] = store

            yield f"data: {json.dumps({'type': 'state_update', 'state': new_state})}\n\n"

        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no"}
    )


@router.get("/state/{conversation_id}")
async def get_state(conversation_id: str):
    store = _state_store.get(conversation_id)
    if not store:
        return {"state": empty_state(), "backup_turns": 0}
    return {"state": store["state"], "backup_turns": len(store["backup"])}


@router.get("/state/{conversation_id}/backup")
async def get_backup(conversation_id: str):
    store = _state_store.get(conversation_id)
    if not store:
        return {"messages": []}
    return {"messages": store.get("backup", [])}


@router.delete("/state/{conversation_id}")
async def reset_state(conversation_id: str):
    _state_store.pop(conversation_id, None)
    return {"reset": True}
