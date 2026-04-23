from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import chat, models, documents, folders, compression

app = FastAPI(title="LLM IDE API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
app.include_router(models.router, prefix="/api/models", tags=["models"])
app.include_router(documents.router, prefix="/api/documents", tags=["documents"])
app.include_router(folders.router, prefix="/api/folders", tags=["folders"])
app.include_router(compression.router, prefix="/api/compression", tags=["compression"])

@app.get("/health")
async def health():
    return {"status": "ok"}
