"""
Progressive summarization of conversation history.
When token count exceeds threshold, old turns are collapsed into a summary.
Uses a cheap/fast model (Haiku or small Ollama model).
"""
import logging
import httpx
from config import settings
from services.compression import count_tokens

logger = logging.getLogger(__name__)

SUMMARY_PROMPT = """Resume esta conversa de forma concisa, preservando:
- Decisões e conclusões tomadas
- Factos técnicos e contexto relevante mencionados pelo utilizador  
- Perguntas em aberto
- Qualquer código, path ou configuração mencionada

Sê extremamente conciso. Máximo 400 tokens. Responde em português."""


async def get_summary_client():
    """Pick summarization backend: Kimi if available, else Ollama."""
    if settings.kimi_api_key:
        return "kimi"
    return "ollama"


async def summarize_turns(turns: list) -> str:
    """Summarize a list of message turns."""
    conversation_text = "\n".join([
        f"{('User' if m['role'] == 'user' else 'Assistant')}: {m['content']}"
        for m in turns
        if m["role"] in ("user", "assistant")
    ])

    backend = await get_summary_client()

    try:
        if backend == "kimi":
            return await _summarize_kimi(conversation_text)
        else:
            return await _summarize_ollama(conversation_text)
    except Exception as e:
        logger.error(f"Summarization failed: {e}")
        # Fallback: truncate
        return f"[Resumo indisponível — {len(turns)} mensagens anteriores]"


async def _summarize_kimi(text: str) -> str:
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"{settings.kimi_base_url}/chat/completions",
            headers={"Authorization": f"Bearer {settings.kimi_api_key}"},
            json={
                "model": "moonshot-v1-8k",  # cheapest kimi model for summarization
                "messages": [
                    {"role": "system", "content": SUMMARY_PROMPT},
                    {"role": "user", "content": text}
                ],
                "max_tokens": 400
            }
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]


async def _summarize_ollama(text: str) -> str:
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            f"{settings.ollama_base_url}/api/chat",
            json={
                "model": "llama3.2",
                "messages": [
                    {"role": "system", "content": SUMMARY_PROMPT},
                    {"role": "user", "content": text}
                ],
                "stream": False
            }
        )
        resp.raise_for_status()
        return resp.json()["message"]["content"]


async def maybe_summarize(messages: list) -> tuple[list, bool]:
    """
    Check if history exceeds threshold. If so, summarize old turns.
    Returns (new_messages, was_summarized).
    """
    threshold = settings.summarization_threshold
    keep_turns = settings.summarization_keep_turns

    # Count tokens of all messages
    total_tokens = sum(count_tokens(
        m["content"] if isinstance(m, dict) else m.content
    ) for m in messages)

    if total_tokens < threshold:
        return messages, False

    # Split: old turns to summarize vs recent turns to keep
    # Keep system messages at front always
    system_msgs = [m for m in messages if (m["role"] if isinstance(m, dict) else m.role) == "system"]
    non_system = [m for m in messages if (m["role"] if isinstance(m, dict) else m.role) != "system"]

    if len(non_system) <= keep_turns:
        return messages, False

    old_turns = non_system[:-keep_turns]
    recent_turns = non_system[-keep_turns:]

    # Normalize to dicts
    old_turns_dicts = [
        {"role": m["role"] if isinstance(m, dict) else m.role,
         "content": m["content"] if isinstance(m, dict) else m.content}
        for m in old_turns
    ]

    summary_text = await summarize_turns(old_turns_dicts)
    summary_msg = {
        "role": "system",
        "content": f"[Resumo da conversa anterior]\n{summary_text}"
    }

    new_messages = system_msgs + [summary_msg] + recent_turns
    logger.info(f"Summarized {len(old_turns)} turns → 1 summary message. "
                f"Tokens: {total_tokens} → {sum(count_tokens(m['content'] if isinstance(m, dict) else m.content) for m in new_messages)}")

    return new_messages, True
