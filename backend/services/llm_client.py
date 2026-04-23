"""
Unified LLM client for Kimi (OpenAI-compatible) and Ollama.
Supports both streaming and non-streaming.
"""
import httpx
import json
import logging
from typing import AsyncIterator, Optional
from config import settings

logger = logging.getLogger(__name__)


async def stream_kimi(messages: list, model: str = "moonshot-v1-128k") -> AsyncIterator[str]:
    headers = {
        "Authorization": f"Bearer {settings.kimi_api_key}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": model,
        "messages": messages,
        "stream": True
    }
    async with httpx.AsyncClient(timeout=120) as client:
        async with client.stream("POST", f"{settings.kimi_base_url}/chat/completions",
                                  headers=headers, json=payload) as resp:
            resp.raise_for_status()
            async for line in resp.aiter_lines():
                if line.startswith("data: "):
                    data = line[6:]
                    if data == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data)
                        delta = chunk["choices"][0]["delta"].get("content", "")
                        if delta:
                            yield delta
                    except Exception:
                        continue


async def stream_ollama(messages: list, model: str = "llama3.2") -> AsyncIterator[str]:
    payload = {
        "model": model,
        "messages": messages,
        "stream": True
    }
    async with httpx.AsyncClient(timeout=120) as client:
        async with client.stream("POST", f"{settings.ollama_base_url}/api/chat",
                                  json=payload) as resp:
            resp.raise_for_status()
            async for line in resp.aiter_lines():
                if line:
                    try:
                        chunk = json.loads(line)
                        content = chunk.get("message", {}).get("content", "")
                        if content:
                            yield content
                        if chunk.get("done"):
                            break
                    except Exception:
                        continue


async def chat_kimi(messages: list, model: str = "moonshot-v1-128k") -> str:
    headers = {
        "Authorization": f"Bearer {settings.kimi_api_key}",
        "Content-Type": "application/json"
    }
    payload = {"model": model, "messages": messages, "stream": False}
    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(
            f"{settings.kimi_base_url}/chat/completions",
            headers=headers, json=payload
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]


async def chat_ollama(messages: list, model: str = "llama3.2") -> str:
    payload = {"model": model, "messages": messages, "stream": False}
    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(
            f"{settings.ollama_base_url}/api/chat", json=payload
        )
        resp.raise_for_status()
        return resp.json()["message"]["content"]


async def list_ollama_models() -> list:
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.get(f"{settings.ollama_base_url}/api/tags")
            resp.raise_for_status()
            return [m["name"] for m in resp.json().get("models", [])]
    except Exception:
        return []


async def list_kimi_models() -> list:
    if not settings.kimi_api_key:
        return []
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.get(
                f"{settings.kimi_base_url}/models",
                headers={"Authorization": f"Bearer {settings.kimi_api_key}"}
            )
            resp.raise_for_status()
            return [m["id"] for m in resp.json().get("data", [])]
    except Exception:
        return ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"]
