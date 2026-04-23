"""
RAG service: index documents and folders into ChromaDB, retrieve relevant chunks.
Uses sentence-transformers for local embeddings (no API needed).
"""
import os
import uuid
import logging
from pathlib import Path
from typing import List, Optional

import chromadb
from chromadb.config import Settings as ChromaSettings

from config import settings

logger = logging.getLogger(__name__)

_client = None
_embedder = None


def get_chroma():
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(
            path=settings.chroma_path,
            settings=ChromaSettings(anonymized_telemetry=False)
        )
    return _client


def get_embedder():
    global _embedder
    if _embedder is None:
        from sentence_transformers import SentenceTransformer
        _embedder = SentenceTransformer("all-MiniLM-L6-v2")
        logger.info("Embedder loaded: all-MiniLM-L6-v2")
    return _embedder


def _embed(texts: List[str]) -> List[List[float]]:
    return get_embedder().encode(texts, show_progress_bar=False).tolist()


def _chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> List[str]:
    words = text.split()
    chunks = []
    for i in range(0, len(words), chunk_size - overlap):
        chunk = " ".join(words[i:i + chunk_size])
        if chunk:
            chunks.append(chunk)
    return chunks


def _parse_file(path: Path) -> Optional[str]:
    suffix = path.suffix.lower()
    try:
        if suffix == ".pdf":
            from pypdf import PdfReader
            reader = PdfReader(str(path))
            return "\n".join(page.extract_text() or "" for page in reader.pages)
        elif suffix == ".docx":
            from docx import Document
            doc = Document(str(path))
            return "\n".join(p.text for p in doc.paragraphs)
        elif suffix in (".md", ".txt", ".py", ".js", ".ts", ".tsx", ".jsx",
                        ".json", ".yaml", ".yml", ".toml", ".rs", ".go",
                        ".java", ".sh", ".env", ".html", ".css"):
            return path.read_text(errors="replace")
        else:
            return None
    except Exception as e:
        logger.warning(f"Could not parse {path}: {e}")
        return None


def index_document(file_path: str, doc_id: str, collection_name: str = "documents") -> dict:
    """Index a single document into ChromaDB."""
    path = Path(file_path)
    text = _parse_file(path)
    if not text:
        return {"error": "Could not parse file", "indexed": False}

    chunks = _chunk_text(text)
    if not chunks:
        return {"error": "Empty document", "indexed": False}

    collection = get_chroma().get_or_create_collection(
        collection_name,
        metadata={"hnsw:space": "cosine"}
    )

    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    embeddings = _embed(chunks)
    metadatas = [{"doc_id": doc_id, "source": str(path), "chunk": i} for i in range(len(chunks))]

    collection.upsert(ids=ids, embeddings=embeddings, documents=chunks, metadatas=metadatas)

    from services.compression import count_tokens
    total_tokens = sum(count_tokens(c) for c in chunks)

    return {
        "indexed": True,
        "chunks": len(chunks),
        "tokens": total_tokens,
        "doc_id": doc_id
    }


def index_folder(folder_path: str, extensions: List[str] = None, recursive: bool = True) -> dict:
    """Index all files in a folder."""
    path = Path(folder_path)
    if not path.exists():
        return {"error": "Folder not found"}

    extensions = extensions or [
        ".py", ".js", ".ts", ".tsx", ".jsx", ".md", ".txt",
        ".json", ".yaml", ".yml", ".toml", ".rs", ".go", ".java"
    ]

    pattern = "**/*" if recursive else "*"
    files = [f for f in path.glob(pattern) if f.is_file() and f.suffix in extensions]

    results = {"indexed": 0, "failed": 0, "files": []}
    for f in files:
        doc_id = str(uuid.uuid5(uuid.NAMESPACE_URL, str(f)))
        result = index_document(str(f), doc_id, collection_name="folders")
        if result.get("indexed"):
            results["indexed"] += 1
            results["files"].append({"path": str(f), "chunks": result["chunks"]})
        else:
            results["failed"] += 1

    return results


def retrieve(query: str, doc_ids: List[str] = None, top_k: int = 5,
             collection_name: str = "documents") -> List[str]:
    """Retrieve relevant chunks for a query."""
    try:
        collection = get_chroma().get_collection(collection_name)
    except Exception:
        return []

    query_embedding = _embed([query])[0]

    where = {"doc_id": {"$in": doc_ids}} if doc_ids else None

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(top_k, collection.count()),
        where=where
    )

    return results["documents"][0] if results["documents"] else []


def retrieve_from_folders(query: str, top_k: int = 5) -> List[str]:
    return retrieve(query, top_k=top_k, collection_name="folders")
