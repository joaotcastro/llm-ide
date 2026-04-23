#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo "╔══════════════════════════════════════╗"
echo "║          LLM IDE - Setup             ║"
echo "╚══════════════════════════════════════╝"
echo ""

# Check Python
if ! command -v python3 &>/dev/null; then
  echo "❌ Python 3 não encontrado. Instala primeiro."
  exit 1
fi

# Check Node
if ! command -v node &>/dev/null; then
  echo "❌ Node.js não encontrado. Instala primeiro: https://nodejs.org"
  exit 1
fi

# Backend setup
echo "📦 Instalando dependências do backend..."
cd "$SCRIPT_DIR/backend"

if [ ! -d ".venv" ]; then
  python3 -m venv .venv
fi

source .venv/bin/activate

pip install --upgrade pip -q
pip install -r requirements.txt -q

# Create .env if missing
if [ ! -f ".env" ]; then
  cat > .env << 'EOF'
# Kimi API (opcional — deixa vazio para usar só Ollama)
KIMI_API_KEY=
KIMI_BASE_URL=https://api.moonshot.cn/v1

# Ollama (local)
OLLAMA_BASE_URL=http://localhost:11434

# Compressão
LLMLINGUA_ENABLED=true
LLMLINGUA_RATE=0.5
SUMMARIZATION_THRESHOLD=6000
SUMMARIZATION_KEEP_TURNS=6

# Dados
CHROMA_PATH=./data/chroma
UPLOADS_PATH=./data/uploads
EOF
  echo "✅ Ficheiro .env criado em backend/.env"
  echo "   → Preenche KIMI_API_KEY se quiseres usar o Kimi"
fi

# Frontend setup
echo "📦 Instalando dependências do frontend..."
cd "$SCRIPT_DIR/frontend"
npm install --silent

echo ""
echo "╔══════════════════════════════════════╗"
echo "║        Setup completo! ✅            ║"
echo "╚══════════════════════════════════════╝"
echo ""
echo "Para iniciar:"
echo ""
echo "  Terminal 1 — backend:"
echo "    cd backend && source .venv/bin/activate && uvicorn main:app --reload"
echo ""
echo "  Terminal 2 — frontend:"
echo "    cd frontend && npm run dev"
echo ""
echo "  Abre: http://localhost:5173"
echo ""
