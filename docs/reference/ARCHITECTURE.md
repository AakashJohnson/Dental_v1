# DCI portal Runtime Architecture

```text
React frontend
  |-- /api/*    -> Node/Express backend -> MongoDB
  `-- /detect/* -> FastAPI detection service -> YOLOv11n/mock -> MongoDB log
```

Inspection flow:

```text
React webcam -> frame capture -> POST /detect/api/detect -> FastAPI
  -> YOLOv11n/mock JSON -> checklist update -> compliance score
  -> Node inspection session events/evidence/completion
```

## Docker Compose

```powershell
Copy-Item .env.compose.example .env
docker compose up --build
```

| Service | URL | Purpose |
|---|---|---|
| Web | http://localhost:5273 | React app and reverse proxy |
| Backend | http://localhost:5000 | Auth, inspection sessions, evidence and reports |
| Detection | http://localhost:8000 | Per-frame detection and scoring |
| MongoDB | mongodb://localhost:27017 | Application and detection data |

The detection container uses the lightweight `mock` target by default. It
implements the complete request/response pipeline without bundling Torch. For
real YOLOv11n, set both `DETECTION_TARGET=yolo` and `DETECT_BACKEND=yolo`.

Uploaded evidence is stored in the `backend-uploads` volume. MongoDB data is
stored in the `mongo-data` volume.

## Repository Layout

```text
frontend/            React, Vite, Nginx and frontend Dockerfile
backend/             Node/Express API
detection-service/   FastAPI detection service
docker-compose.yml   Full local stack
```
