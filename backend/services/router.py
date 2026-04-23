"""
Auto-routing: detects the subject of the conversation and picks the best model.
Rules are user-configurable via routing_rules.json.
"""
import json
import re
from pathlib import Path
from typing import Optional, Tuple
from models.schemas import Provider

DEFAULT_RULES = [
    {
        "name": "code",
        "keywords": ["código", "code", "bug", "error", "function", "class", "import",
                     "python", "javascript", "typescript", "rust", "golang", "java",
                     "sql", "bash", "script", "api", "git", "dockerfile", "debug",
                     "compile", "syntax", "exception", "traceback", "segfault"],
        "patterns": ["```", "def ", "function ", "class ", "import ", "from "],
        "provider": "kimi",
        "model": None,  # uses default for provider
        "reason": "Kimi Code é especializado em código"
    },
    {
        "name": "analysis",
        "keywords": ["analisa", "analyze", "summarize", "resume", "explain", "explica",
                     "compare", "compara", "research", "estuda", "documenta"],
        "patterns": [],
        "provider": "kimi",
        "model": None,
        "reason": "Kimi tem contexto longo para análise"
    },
    {
        "name": "general",
        "keywords": [],
        "patterns": [],
        "provider": "ollama",
        "model": None,
        "reason": "Ollama local para conversas gerais"
    }
]

RULES_PATH = Path("./data/routing_rules.json")


def _default_model(provider: str) -> str:
    defaults = {
        "kimi": "moonshot-v1-128k",
        "ollama": "llama3.2"
    }
    return defaults.get(provider, "llama3.2")


def load_rules() -> list:
    if RULES_PATH.exists():
        return json.loads(RULES_PATH.read_text())
    return DEFAULT_RULES


def save_rules(rules: list):
    RULES_PATH.parent.mkdir(parents=True, exist_ok=True)
    RULES_PATH.write_text(json.dumps(rules, indent=2, ensure_ascii=False))


def detect_subject(messages: list) -> str:
    """Classify the conversation subject."""
    # Use last 3 user messages for detection
    user_texts = [
        m["content"] if isinstance(m, dict) else m.content
        for m in messages
        if (m["role"] if isinstance(m, dict) else m.role) == "user"
    ][-3:]
    
    combined = " ".join(user_texts).lower()
    return combined


def route_request(messages: list, requested_provider: str = "auto") -> Tuple[str, str, str]:
    """
    Returns (provider, model_id, reason).
    If user explicitly picked a provider, respect it.
    """
    if requested_provider != "auto":
        return requested_provider, _default_model(requested_provider), "Manual selection"

    rules = load_rules()
    text = detect_subject(messages)

    for rule in rules:
        # Check keywords
        for kw in rule.get("keywords", []):
            if kw.lower() in text:
                provider = rule["provider"]
                model = rule.get("model") or _default_model(provider)
                return provider, model, rule["reason"]

        # Check patterns
        for pattern in rule.get("patterns", []):
            if pattern.lower() in text:
                provider = rule["provider"]
                model = rule.get("model") or _default_model(provider)
                return provider, model, rule["reason"]

    # Fallback: last rule (general)
    fallback = rules[-1]
    provider = fallback["provider"]
    return provider, _default_model(provider), fallback["reason"]
