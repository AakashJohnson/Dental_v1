# DCI portal

DCI portal is organized as three application services:

```text
frontend/            React + Vite web application
backend/             Node + Express API
detection-service/   FastAPI + YOLO/mock detection service
```

Run the frontend locally:

```powershell
cd frontend
npm run dev
```

Run the complete containerized stack:

```powershell
Copy-Item .env.compose.example .env
docker compose up --build
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for service URLs and architecture.
