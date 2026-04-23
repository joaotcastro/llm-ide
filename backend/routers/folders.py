import json
import os
from pathlib import Path
from fastapi import APIRouter, HTTPException
from models.schemas import FolderIndexRequest
from services.rag import index_folder
from config import settings

router = APIRouter()

_FOLDERS_REGISTRY_PATH = Path(settings.chroma_path).parent / "folder_registry.json"
_indexed_folders: dict = {}


def _load_folders():
    global _indexed_folders
    if _FOLDERS_REGISTRY_PATH.exists():
        try:
            _indexed_folders = json.loads(_FOLDERS_REGISTRY_PATH.read_text(encoding="utf-8"))
        except Exception:
            _indexed_folders = {}
    else:
        _indexed_folders = {}


def _save_folders():
    _FOLDERS_REGISTRY_PATH.parent.mkdir(parents=True, exist_ok=True)
    _FOLDERS_REGISTRY_PATH.write_text(json.dumps(_indexed_folders, indent=2, ensure_ascii=False), encoding="utf-8")


# Load on startup
_load_folders()


@router.post("/index")
async def index_folder_route(req: FolderIndexRequest):
    path = Path(req.path).expanduser().resolve()
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Path not found: {path}")
    if not path.is_dir():
        raise HTTPException(status_code=400, detail="Path is not a directory")

    result = index_folder(str(path), req.file_extensions, req.recursive)
    _indexed_folders[str(path)] = {
        "path": str(path),
        "name": path.name,
        **result
    }
    _save_folders()
    return _indexed_folders[str(path)]


@router.get("/")
async def list_folders():
    return list(_indexed_folders.values())


@router.get("/browse")
async def browse_directory(path: str = "~"):
    """List directory contents for folder picker."""
    resolved = Path(path).expanduser().resolve()
    if not resolved.exists() or not resolved.is_dir():
        raise HTTPException(status_code=404, detail="Directory not found")

    entries = []
    try:
        for item in sorted(resolved.iterdir()):
            if item.name.startswith("."):
                continue
            entries.append({
                "name": item.name,
                "path": str(item),
                "is_dir": item.is_dir(),
                "size": item.stat().st_size if item.is_file() else None
            })
    except PermissionError:
        raise HTTPException(status_code=403, detail="Permission denied")

    return {
        "current": str(resolved),
        "parent": str(resolved.parent),
        "entries": entries
    }


@router.delete("/")
async def remove_folder(path: str):
    _indexed_folders.pop(path, None)
    _save_folders()
    return {"removed": True}
