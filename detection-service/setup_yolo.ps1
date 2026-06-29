# Setup script for YOLOv11n video detection testing
# Run: .\setup_yolo.ps1

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "DantaDrishti - YOLOv11n Video Detection Setup" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# Check if Python is installed
try {
    $pythonVersion = python --version 2>&1
    Write-Host "[1/4] Python is installed: $pythonVersion" -ForegroundColor Green
}
catch {
    Write-Host "[ERROR] Python is not installed or not in PATH" -ForegroundColor Red
    Write-Host "Please install Python 3.9+ from https://www.python.org/" -ForegroundColor Yellow
    exit 1
}

# Create virtual environment if it doesn't exist
if (-not (Test-Path ".venv")) {
    Write-Host "[2/4] Creating virtual environment..." -ForegroundColor Cyan
    python -m venv .venv
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] Failed to create virtual environment" -ForegroundColor Red
        exit 1
    }
}
else {
    Write-Host "[2/4] Virtual environment already exists, skipping..." -ForegroundColor Yellow
}

# Activate virtual environment
Write-Host "[3/4] Activating virtual environment and installing dependencies..." -ForegroundColor Cyan
& .\.venv\Scripts\Activate.ps1

# Upgrade pip
Write-Host "    Upgrading pip..." -ForegroundColor Gray
python -m pip install --upgrade pip --quiet | Out-Null

# Install requirements
Write-Host "    Installing requirements..." -ForegroundColor Gray
pip install --quiet -r requirements.txt
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to install requirements" -ForegroundColor Red
    exit 1
}

# Install additional dependencies for video processing
Write-Host "    Installing opencv-python..." -ForegroundColor Gray
pip install --quiet opencv-python

# Download YOLOv11n model
Write-Host "[4/4] Downloading YOLOv11n model (first time only)..." -ForegroundColor Cyan
python -c "from ultralytics import YOLO; model = YOLO('yolo11n.pt'); print('✓ Model ready!')"

if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to download model" -ForegroundColor Red
    Write-Host "You can try again or manually run: python -m ultralytics.cli predict model=yolo11n.pt" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Setup completed successfully!" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Place your dental clinic video in this folder" -ForegroundColor Gray
Write-Host "  2. Run: python test_yolo_video.py your_video.mp4 --output output.mp4" -ForegroundColor Gray
Write-Host ""
Write-Host "For more details, see YOLO_VIDEO_TEST.md" -ForegroundColor Cyan
Write-Host ""
