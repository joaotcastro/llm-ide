"""
State rewriting service.
Instead of appending messages, rewrites a compact state object after each turn.
Keeps a backup of the full history for rollback/reference.

State structure:
{
  "goal": "what the user is trying to achieve",
  "context": "key facts, constraints, decisions made",
  "artifacts": ["file.py", "schema.sql", ...],  # things being built
  "open_questions": ["..."],
  "last_exchange_summary": "brief summary of last turn"
}
"""
import json
import logging
from config import settings
from services.llm_client import chat_kimi, chat_ollama

logger = logging.getLogger(__name__)

STATE_SYSTEM_PROMPT = """És um sistema de gestão de estado de conversa.
O teu trabalho é manter um objeto JSON compacto que represente o estado atual da conversa.

Após cada turn, atualiza o estado com APENAS a informação nova e relevante.
Elimina informação redundante ou ultrapassada.
Sê extremamente conciso — o objetivo é minimizar tokens mantendo contexto útil.

Responde SEMPRE com JSON válido e nada mais, sem markdown, sem backticks."""

STATE_UPDATE_PROMPT = """Estado atual:
{state}

Último turn:
User: {user_msg}
Assistant: {assistant_msg}

Atualiza o estado JSON com o seguinte schema:
{{
  "goal": "objetivo principal do utilizador (1 frase)",
  "context": "factos técnicos, decisões, configurações, código relevante (máx 300 tokens)",
  "artifacts": ["lista de ficheiros/componentes sendo construídos"],
  "open_questions": ["questões por resolver"],
  "last_exchange_summary": "resumo do último turn (1-2 frases)"
}}

Responde só com o JSON atualizado."""

INJECT_STATE_PROMPT = """Contexto da conversa (estado comprimido):
{state_text}

Turno anterior: {last_exchange}"""


async def update_state(current_state: dict, user_msg: str, assistant_msg: str,
                       provider: str = "ollama") -> dict:
    """Update state object after a turn."""
    state_json = json.dumps(current_state, ensure_ascii=False, indent=2)

    prompt = STATE_UPDATE_PROMPT.format(
        state=state_json,
        user_msg=user_msg[:800],  # cap to avoid runaway tokens
        assistant_msg=assistant_msg[:800]
    )

    try:
        if provider == "kimi" and settings.kimi_api_key:
            raw = await chat_kimi(
                [{"role": "system", "content": STATE_SYSTEM_PROMPT},
                 {"role": "user", "content": prompt}],
                model="moonshot-v1-8k"
            )
        else:
            raw = await chat_ollama(
                [{"role": "system", "content": STATE_SYSTEM_PROMPT},
                 {"role": "user", "content": prompt}],
                model="llama3.2"
            )

        # Strip markdown fences if present
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        raw = raw.strip()

        new_state = json.loads(raw)
        logger.info(f"State updated: {len(json.dumps(new_state))} chars")
        return new_state

    except Exception as e:
        logger.error(f"State update failed: {e}")
        return current_state  # keep old state on failure


def state_to_context_message(state: dict) -> dict:
    """Convert state object to a system message for injection."""
    if not state:
        return {"role": "system", "content": ""}  # Return empty dict instead of None

    lines = []
    if state.get("goal"):
        lines.append(f"Objetivo: {state['goal']}")
    if state.get("context"):
        lines.append(f"\nContexto técnico:\n{state['context']}")
    if state.get("artifacts"):
        lines.append(f"\nArtifactos: {', '.join(state['artifacts'])}")
    if state.get("open_questions"):
        lines.append(f"\nQuestões abertas: {'; '.join(state['open_questions'])}")
    if state.get("last_exchange_summary"):
        lines.append(f"\nÚltimo turn: {state['last_exchange_summary']}")

    return {
        "role": "system",
        "content": "[Estado da conversa]\n" + "\n".join(lines)
    }


def build_state_messages(state: dict, recent_turns: list, new_user_msg: str) -> list:
    """
    Build minimal message list for state mode:
    [state_context, last N turns, new message]
    """
    messages = []

    state_msg = state_to_context_message(state)
    if state_msg:
        messages.append(state_msg)

    # Only keep last 2 turns (4 messages) for flow continuity
    messages.extend(recent_turns[-4:])
    messages.append({"role": "user", "content": new_user_msg})

    return messages


def empty_state() -> dict:
    return {
        "goal": "",
        "context": "",
        "artifacts": [],
        "open_questions": [],
        "last_exchange_summary": ""
    }
