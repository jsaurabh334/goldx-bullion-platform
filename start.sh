#!/bin/bash
# Gold FX MLM Platform Startup Script

echo "=================================================="
echo "    ✨ Starting Gold FX MLM Platform Systems ✨   "
echo "=================================================="

# Kill any existing processes on 8085 or 5173 if running
lsof -ti:8085 | xargs kill -9 2>/dev/null
lsof -ti:5173 | xargs kill -9 2>/dev/null

# 1. Start Go Backend
echo "Starting Go REST API backend on port 8085..."
cd "$(dirname "$0")/backend"
./goldx-server &
BACKEND_PID=$!

# 2. Start React Frontend
echo "Starting React Frontend on port 5173..."
cd "../frontend"
npm run dev -- --host &
FRONTEND_PID=$!

echo ""
echo "🚀 Both services are now running!"
echo "👉 Frontend URL: http://localhost:5173"
echo "👉 Backend API:  http://localhost:8085"
echo ""
echo "Press Ctrl+C to stop both servers."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM
wait
