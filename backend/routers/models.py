from fastapi import APIRouter
from services.llm_client import list_ollama_models, list_kimi_models
from services.router import load_rules, save_rules

router = APIRouter()


@router.get("/")
async def get_models():
    ollama = await list_ollama_models()
    kimi = await list_kimi_models()
    return {
        "ollama": [{"id": m, "provider": "ollama"} for m in ollama],
        "kimi": [{"id": m, "provider": "kimi"} for m in kimi]
    }


@router.get("/routing-rules")
async def get_routing_rules():
    return load_rules()


@router.put("/routing-rules")
async def update_routing_rules(rules: list):
    save_rules(rules)
    return {"saved": True}
