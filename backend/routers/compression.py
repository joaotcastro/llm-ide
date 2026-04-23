from fastapi import APIRouter
from services.compression import compress_text, count_tokens

router = APIRouter()


@router.post("/preview")
async def preview_compression(body: dict):
    """Preview compression of a text without sending to LLM."""
    text = body.get("text", "")
    rate = float(body.get("rate", 0.5))
    result = compress_text(text, rate=rate)
    return result
