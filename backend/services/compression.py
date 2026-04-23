"""
LLMLingua-2 compression service.
Falls back gracefully if model not downloaded yet.
"""
import tiktoken
import logging
from typing import Optional

logger = logging.getLogger(__name__)

_compressor = None
_compressor_failed = False


def _get_compressor():
    global _compressor, _compressor_failed
    if _compressor is not None:
        return _compressor
    if _compressor_failed:
        return None
    try:
        from llmlingua import PromptCompressor
        _compressor = PromptCompressor(
            model_name="microsoft/llmlingua-2-xlm-roberta-large",
            use_llmlingua2=True,
            device_map="cuda" if _cuda_available() else "cpu"
        )
        logger.info("LLMLingua-2 loaded successfully")
        return _compressor
    except Exception as e:
        logger.warning(f"LLMLingua not available: {e}. Running without compression.")
        _compressor_failed = True
        return None


def _cuda_available() -> bool:
    try:
        import torch
        return torch.cuda.is_available()
    except ImportError:
        return False


def count_tokens(text: str, model: str = "gpt-4") -> int:
    try:
        enc = tiktoken.encoding_for_model(model)
    except Exception:
        enc = tiktoken.get_encoding("cl100k_base")
    return len(enc.encode(text))


def compress_text(text: str, rate: float = 0.5, force_tokens: list = None) -> dict:
    """
    Compress text using LLMLingua-2.
    Returns {"compressed": str, "original_tokens": int, "compressed_tokens": int, "ratio": float}
    """
    original_tokens = count_tokens(text)

    compressor = _get_compressor()
    if compressor is None:
        return {
            "compressed": text,
            "original_tokens": original_tokens,
            "compressed_tokens": original_tokens,
            "ratio": 1.0,
            "method": "none"
        }

    try:
        result = compressor.compress_prompt(
            text,
            rate=rate,
            force_tokens=force_tokens or ['\n', '?', '.', '!', ':']
        )
        compressed = result["compressed_prompt"]
        compressed_tokens = count_tokens(compressed)
        ratio = compressed_tokens / original_tokens if original_tokens > 0 else 1.0

        return {
            "compressed": compressed,
            "original_tokens": original_tokens,
            "compressed_tokens": compressed_tokens,
            "ratio": ratio,
            "method": "llmlingua2"
        }
    except Exception as e:
        logger.error(f"LLMLingua compression failed: {e}")
        return {
            "compressed": text,
            "original_tokens": original_tokens,
            "compressed_tokens": original_tokens,
            "ratio": 1.0,
            "method": "error"
        }


def compress_messages(messages: list, rate: float = 0.5) -> tuple[list, dict]:
    """
    Compress all non-system messages. Returns (compressed_messages, stats).
    """
    total_before = 0
    total_after = 0
    compressed_messages = []

    for msg in messages:
        role = msg["role"] if isinstance(msg, dict) else msg.role
        content = msg["content"] if isinstance(msg, dict) else msg.content

        if role == "system":
            # Don't compress system prompts — they're usually critical
            total_before += count_tokens(content)
            total_after += count_tokens(content)
            compressed_messages.append({"role": role, "content": content})
            continue

        result = compress_text(content, rate=rate)
        total_before += result["original_tokens"]
        total_after += result["compressed_tokens"]

        compressed_messages.append({
            "role": role,
            "content": result["compressed"],
            "compressed": result["ratio"] < 0.95
        })

    stats = {
        "original_tokens": total_before,
        "compressed_tokens": total_after,
        "ratio": total_after / total_before if total_before > 0 else 1.0
    }

    return compressed_messages, stats
