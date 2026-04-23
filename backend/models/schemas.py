from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from enum import Enum


class Provider(str, Enum):
    KIMI = "kimi"
    OLLAMA = "ollama"
    AUTO = "auto"


class ContextMode(str, Enum):
    APPEND = "append"   # classic full history
    STATE = "state"     # rewrite state each turn
    AUTO = "auto"       # auto-detect + keep full backup


class Message(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str
    tokens: Optional[int] = None
    compressed: Optional[bool] = False


class ChatRequest(BaseModel):
    messages: List[Message]
    provider: Provider = Provider.AUTO
    model: Optional[str] = None
    document_ids: List[str] = Field(default_factory=list)
    folder_paths: List[str] = Field(default_factory=list)
    compression_enabled: bool = True
    summarization_enabled: bool = True
    stream: bool = True
    context_mode: ContextMode = ContextMode.AUTO
    current_state: Optional[dict] = None
    conversation_id: Optional[str] = None


class ChatResponse(BaseModel):
    content: str
    model_used: str
    provider_used: str
    tokens_before: int
    tokens_after: int
    compression_ratio: float
    summarized: bool


class ModelInfo(BaseModel):
    id: str
    name: str
    provider: Provider
    context_window: int
    best_for: List[str]


class DocumentMeta(BaseModel):
    id: str
    name: str
    path: str
    size: int
    tokens: int
    indexed: bool


class FolderIndexRequest(BaseModel):
    path: str
    recursive: bool = True
    file_extensions: List[str] = Field(default_factory=lambda: [
        ".py", ".js", ".ts", ".tsx", ".jsx", ".md", ".txt",
        ".json", ".yaml", ".yml", ".toml", ".rs", ".go", ".java"
    ])


class CompressionStats(BaseModel):
    original_tokens: int
    compressed_tokens: int
    ratio: float
    method: str
