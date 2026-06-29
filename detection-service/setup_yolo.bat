@echo off
REM Setup script for YOLOv11n video detection testing
REM This script sets up the environment and downloads the YOLOv11n model

setlocal enabledelayedexpansion

cd /d "%~dp0"

echo.
echo ============================================================
echo DantaDrishti - YOLOv11n Video Detection Setup
echo ============================================================
echo.

REM Check if Python is installed
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.9+ from https://www.python.org/
    pause
    exit /b 1
)

echo [1/4] Checking Python installation...
python --version

REM Create virtual environment if it doesn't exist
if not exist ".venv" (
    echo [2/4] Creating virtual environment...
    python -m venv .venv
    if %errorlevel% neq 0 (
        echo ERROR: Failed to create virtual environment
        pause
        exit /b 1
    )
) else (
    echo [2/4] Virtual environment already exists, skipping...
)

REM Activate virtual environment
echo [3/4] Activating virtual environment and installing dependencies...
call .venv\Scripts\activate.bat

REM Upgrade pip
python -m pip install --upgrade pip --quiet

REM Install requirements
pip install --quiet -r requirements.txt

if %errorlevel% neq 0 (
    echo ERROR: Failed to install requirements
    pause
    exit /b 1
)

REM Install additional dependencies for video processing
pip install --quiet opencv-python

echo [4/4] Downloading YOLOv11n model...
python -c "from ultralytics import YOLO; print('Downloading YOLOv11n model (first time only)...'); model = YOLO('yolo11n.pt'); print('Model ready!')"

if %errorlevel% neq 0 (
    echo ERROR: Failed to download model
    echo You can try again or manually run: python -m ultralytics.cli predict model=yolo11n.pt
    pause
    exit /b 1
)

echo.
echo ============================================================
echo Setup completed successfully!
echo ============================================================
echo.
echo Next steps:
echo 1. Place your dental clinic video in this folder
echo 2. Run: python test_yolo_video.py your_video.mp4 --output output.mp4
echo.
echo For more details, see YOLO_VIDEO_TEST.md
echo.
pause
