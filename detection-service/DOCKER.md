# Detection Service Container

The repository root `docker-compose.yml` builds the `mock` target with
`requirements-docker.txt` and `DETECT_BACKEND=mock` by default. This provides
the complete API flow without the large Torch and Ultralytics dependencies.

For real YOLOv11n inference, set `DETECTION_TARGET=yolo` and
`DETECT_BACKEND=yolo`. The `yolo` target installs `requirements.txt`.
