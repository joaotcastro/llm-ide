#!/bin/bash
# LLM IDE Startup Script

cd /home/joao/llm-ide

# Start backend
cd backend
source venv/bin/activate
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "Backend started on PID $BACKEND_PID"

# Start frontend
cd ../frontend
npm run dev &
FRONTEND_PID=$!
echo "Frontend started on PID $FRONTEND_PID"

echo ""
echo "LLM IDE is running!"
echo "Backend: http://192.168.1.194:8000"
echo "Frontend: http://192.168.1.194:5173"
echo ""
echo "Press Ctrl+C to stop both services"

# Wait for interrupt
trap "kill $BACKEND_PID $FRONTEND_PID; exit" INT
wait
