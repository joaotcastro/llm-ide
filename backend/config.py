from pydantic_settings import BaseSettings
from pydantic import Field
from pathlib import Path

class Settings(BaseSettings):
    # Kimi API
    kimi_api_key: str = Field(default="", env="KIMI_API_KEY")
    kimi_base_url: str = Field(default="https://api.moonshot.cn/v1", env="KIMI_BASE_URL")

    # Ollama
    ollama_base_url: str = Field(default="http://localhost:11434", env="OLLAMA_BASE_URL")

    # Compression
    llmlingua_enabled: bool = Field(default=True, env="LLMLINGUA_ENABLED")
    llmlingua_rate: float = Field(default=0.5, env="LLMLINGUA_RATE")
    summarization_threshold: int = Field(default=6000, env="SUMMARIZATION_THRESHOLD")
    summarization_keep_turns: int = Field(default=6, env="SUMMARIZATION_KEEP_TURNS")
    summarization_model: str = Field(default="auto", env="SUMMARIZATION_MODEL")

    # Storage
    chroma_path: str = Field(default="./data/chroma", env="CHROMA_PATH")
    uploads_path: str = Field(default="./data/uploads", env="UPLOADS_PATH")

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

settings = Settings()

# Ensure directories exist
Path(settings.chroma_path).mkdir(parents=True, exist_ok=True)
Path(settings.uploads_path).mkdir(parents=True, exist_ok=True)
