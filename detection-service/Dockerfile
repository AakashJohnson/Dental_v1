# DantaDrishti detection microservice (FastAPI).
# Build target "mock" is lightweight; target "yolo" installs Ultralytics/Torch.
FROM python:3.12-slim AS base

WORKDIR /app

COPY app ./app
COPY main.py ./

ENV HOST=0.0.0.0
ENV PORT=8000
EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

FROM base AS yolo
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
ENV DETECT_BACKEND=yolo

FROM base AS mock
COPY requirements-docker.txt ./
RUN pip install --no-cache-dir -r requirements-docker.txt
ENV DETECT_BACKEND=mock
