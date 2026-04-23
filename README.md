# LLM IDE

IDE de chat local com compressão de contexto, RAG e routing automático de modelos.

## Funcionalidades

- **LLMLingua-2** — compressão de tokens por mensagem (até 50-80% menos tokens)
- **Sumarização progressiva** — histórico longo → resumo automático via Haiku/Ollama
- **RAG** — indexa documentos e pastas, injeta contexto relevante por query
- **Routing automático** — deteta o assunto e escolhe Kimi (código/análise) ou Ollama (geral)
- **Streaming SSE** — respostas em tempo real
- **Multi-conversa** — sidebar com histórico de conversas

## Requisitos

- Python 3.10+
- Node.js 18+
- [Ollama](https://ollama.ai) instalado e a correr (para modelos locais)
- Kimi API key (opcional — para `moonshot-v1-128k`)

## Instalação

```bash
chmod +x setup.sh start.sh
./setup.sh
```

Edita `backend/.env` com a tua Kimi API key (opcional).

## Arrancar

```bash
./start.sh
```

Abre http://localhost:5173

Ou manualmente:

```bash
# Terminal 1
cd backend && source .venv/bin/activate && uvicorn main:app --reload

# Terminal 2
cd frontend && npm run dev
```

## Configuração

### `.env` (backend)

| Variável | Default | Descrição |
|---|---|---|
| `KIMI_API_KEY` | `` | API key do Kimi (moonshot) |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | URL do Ollama |
| `LLMLINGUA_ENABLED` | `true` | Ativar LLMLingua-2 |
| `LLMLINGUA_RATE` | `0.5` | Taxa de compressão (0.2–0.9) |
| `SUMMARIZATION_THRESHOLD` | `6000` | Tokens até sumarizar |
| `SUMMARIZATION_KEEP_TURNS` | `6` | Turns recentes a preservar |

### Routing automático

As regras de routing estão em `backend/data/routing_rules.json` (criado automaticamente).
Podes editar via API:

```bash
GET  /api/models/routing-rules
PUT  /api/models/routing-rules
```

Por defeito:
- Código/debug/scripts → **Kimi Code**
- Análise/documentos → **Kimi**  
- Tudo o resto → **Ollama local**

## API

### Chat
```
POST /api/chat/stream          # SSE streaming
```

### Documentos
```
POST /api/documents/upload     # Upload ficheiro
GET  /api/documents/           # Listar documentos
DELETE /api/documents/{id}     # Remover
```

### Pastas
```
POST /api/folders/index        # Indexar pasta
GET  /api/folders/browse       # Browser de filesystem
GET  /api/folders/             # Pastas indexadas
```

### Compressão
```
POST /api/compression/preview  # Preview compressão sem enviar
```

## Notas LLMLingua

Na primeira utilização, o modelo `llmlingua-2-xlm-roberta-large` (~1.3GB) é descarregado automaticamente do HuggingFace. Se não tiveres GPU, corre em CPU (mais lento mas funcional).

Para desativar temporariamente: `LLMLINGUA_ENABLED=false` no `.env`.

## Estrutura

```
llm-ide/
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── models/schemas.py
│   ├── routers/          # chat, documents, folders, models, compression
│   ├── services/         # llm_client, compression, summarizer, rag, router
│   └── data/             # chroma db, uploads
├── frontend/
│   └── src/
│       ├── App.jsx
│       ├── store/chat.js
│       ├── api/client.js
│       └── components/   # Message, ChatInput, Sidebar, ContextPanel, TokenBadge
├── setup.sh
└── start.sh
```
