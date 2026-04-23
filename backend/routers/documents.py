import uuid
import shutil
import json
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException
from services.rag import index_document
from services.compression import count_tokens
from config import settings

router = APIRouter()

_DOC_REGISTRY_PATH = Path(settings.chroma_path).parent / "doc_registry.json"
_doc_registry: dict = {}


def _load_registry():
    global _doc_registry
    if _DOC_REGISTRY_PATH.exists():
        try:
            _doc_registry = json.loads(_DOC_REGISTRY_PATH.read_text(encoding="utf-8"))
        except Exception:
            _doc_registry = {}
    else:
        _doc_registry = {}


def _save_registry():
    _DOC_REGISTRY_PATH.parent.mkdir(parents=True, exist_ok=True)
    _DOC_REGISTRY_PATH.write_text(json.dumps(_doc_registry, indent=2, ensure_ascii=False), encoding="utf-8")


# Load on startup
_load_registry()


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    doc_id = str(uuid.uuid4())
    dest = Path(settings.uploads_path) / f"{doc_id}_{file.filename}"
    
    with open(dest, "wb") as f:
        content = await file.read()
        f.write(content)

    result = index_document(str(dest), doc_id)

    meta = {
        "id": doc_id,
        "name": file.filename,
        "path": str(dest),
        "size": len(content),
        "tokens": result.get("tokens", 0),
        "indexed": result.get("indexed", False),
        "chunks": result.get("chunks", 0)
    }
    _doc_registry[doc_id] = meta
    _save_registry()
    return meta


@router.get("/")
async def list_documents():
    return list(_doc_registry.values())


@router.delete("/{doc_id}")
async def delete_document(doc_id: str):
    meta = _doc_registry.pop(doc_id, None)
    if meta:
        try:
            Path(meta["path"]).unlink(missing_ok=True)
        except Exception:
            pass
    _save_registry()
    return {"deleted": True}
