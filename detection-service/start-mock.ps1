$ErrorActionPreference = "Stop"

Push-Location $PSScriptRoot
try {
  $venvPython = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
  if (-not (Test-Path -LiteralPath $venvPython)) {
    python -m venv (Join-Path $PSScriptRoot ".venv")
  }

  & $venvPython -m pip install --upgrade pip
  & $venvPython -m pip install -r (Join-Path $PSScriptRoot "requirements-docker.txt")

  $env:DETECT_BACKEND = "mock"
  & $venvPython -m uvicorn main:app --reload --port 8000
} finally {
  Pop-Location
}
