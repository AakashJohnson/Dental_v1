# DantaDrishti - Environment Verification
# Run:  powershell -ExecutionPolicy Bypass -File scripts\verify-env.ps1
# Read-only diagnostics. Does not install or start anything.

$ErrorActionPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot

function Result($label, $ok, $detail) {
  $tag = if ($ok) { '[PASS]' } else { '[FAIL]' }
  $color = if ($ok) { 'Green' } else { 'Red' }
  Write-Host ("  {0} {1,-26} {2}" -f $tag, $label, $detail) -ForegroundColor $color
}
function Warn($label, $detail) {
  Write-Host ("  [WARN] {0,-26} {1}" -f $label, $detail) -ForegroundColor Yellow
}
# Windows PowerShell 5.1 has no "??" operator — use this instead.
function Or2($a, $b) { if ($a) { $a } else { $b } }

Write-Host "============================================================"
Write-Host "  DantaDrishti - Environment Verification"
Write-Host "============================================================`n"

# ── Node ──
$node = (& node -v) 2>$null
Result 'Node.js' ([bool]$node) (Or2 $node 'NOT FOUND - install from nodejs.org')

# ── npm ──
$npm = (& npm -v) 2>$null
Result 'npm' ([bool]$npm) (Or2 $npm 'NOT FOUND')

# ── Python ──
$py = (& python --version) 2>$null
Result 'Python' ([bool]$py) (Or2 $py 'NOT FOUND - install Python 3.10+')

# ── pip ──
$pip = (& python -m pip --version 2>$null | Select-Object -First 1)
Result 'pip' ([bool]$pip) (Or2 $pip 'NOT FOUND')

# ── Which interpreter has the detection stack (global vs venv) ──
$venvPy = Join-Path $root 'detection-service\.venv\Scripts\python.exe'
$detPy  = if (Test-Path $venvPy) { $venvPy } else { 'python' }
if ($detPy -eq $venvPy) { Write-Host "  [info] Detection interpreter: venv (.venv)" -ForegroundColor Cyan }
else { Write-Host "  [info] Detection interpreter: global python" -ForegroundColor Cyan }

# ── Torch + CUDA ──
$torch = (& $detPy -c "import torch;print(torch.__version__)") 2>$null
if ($torch) {
  $cuda = (& $detPy -c "import torch;print(torch.cuda.is_available())") 2>$null
  Result 'Torch' $true "$torch"
  if ($cuda -eq 'True') {
    $dev = (& $detPy -c "import torch;print(torch.cuda.get_device_name(0))") 2>$null
    Result 'CUDA available' $true "$dev"
  } else {
    Warn 'CUDA available' 'False - will run on CPU (~10x slower; use DETECT_BACKEND=mock for demo)'
  }
} else {
  Result 'Torch' $false 'NOT installed - run start-all.bat (creates venv + installs)'
  Result 'CUDA available' $false 'torch missing'
}

# ── Grounding DINO / pipeline deps ──
foreach ($pkg in @('transformers','supervision','cv2','rapidfuzz','fastapi','uvicorn','dotenv','PIL')) {
  $v = (& $detPy -c "import $pkg; print(getattr($pkg,'__version__','ok'))") 2>$null
  Result "py: $pkg" ([bool]$v) (Or2 $v 'MISSING')
}

# ── MongoDB ──
$mongo = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue
Result 'MongoDB (27017)' ($mongo.TcpTestSucceeded) ($(if ($mongo.TcpTestSucceeded) { 'reachable' } else { 'NOT reachable - net start MongoDB' }))

# ── Project pieces ──
Result 'backend\node_modules'  (Test-Path (Join-Path $root 'backend\node_modules'))  'npm install in backend if FAIL'
Result 'frontend\node_modules' (Test-Path (Join-Path $root 'frontend\node_modules')) 'npm install in frontend if FAIL'
Result 'backend\.env'          (Test-Path (Join-Path $root 'backend\.env'))          'copied from .env.example by start-all.bat'

Write-Host "`n============================================================"
Write-Host "  Done. Fix any [FAIL] above, then run scripts\start-all.bat"
Write-Host "============================================================"