# Setup script for FASHN VTON v1.5 local microservice on Windows
# Requires Python 3.10+ (no Git required — downloads ZIP automatically if git is absent)

$ErrorActionPreference = "Stop"

Write-Host "=== Setting up BUTIK PUTRI FASHN VTON v1.5 Service ===" -ForegroundColor Cyan

# Check Python 3.10+ availability (avoid Windows Store stub)
$pyCmd = $null
foreach ($candidate in @("py", "python")) {
    if (Get-Command $candidate -ErrorAction SilentlyContinue) {
        try {
            $ver = & $candidate -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')" 2>$null
            if ($LASTEXITCODE -eq 0 -and $ver -match '^3\.(1[0-9]|[2-9][0-9])') {
                $pyCmd = $candidate
                break
            }
        } catch {}
    }
}

if (-not $pyCmd) {
    Write-Host "Python 3.10+ is not installed yet." -ForegroundColor Red
    Write-Host "Install Python 3.11 with: winget install Python.Python.3.11 --accept-package-agreements --accept-source-agreements" -ForegroundColor Yellow
    Write-Host "Then open a new PowerShell window and run .\setup.ps1 again." -ForegroundColor Yellow
    exit 1
}

if (-not (Test-Path "fashn-vton-1.5")) {
    if (Get-Command git -ErrorAction SilentlyContinue) {
        git clone https://github.com/fashn-AI/fashn-vton-1.5.git
    } else {
        Write-Host "Git not found. Downloading fashn-vton-1.5 ZIP from GitHub..." -ForegroundColor Yellow
        $zipPath = "fashn-vton-1.5.zip"
        Invoke-WebRequest -Uri "https://github.com/fashn-AI/fashn-vton-1.5/archive/refs/heads/main.zip" -OutFile $zipPath
        Expand-Archive -Path $zipPath -DestinationPath "." -Force
        Rename-Item -Path "fashn-vton-1.5-main" -NewName "fashn-vton-1.5"
        Remove-Item -Path $zipPath -Force
    }
}

& $pyCmd -m venv .venv
.\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip
pip install -r requirements.txt
pip install -e ./fashn-vton-1.5

# If no NVIDIA GPU is present, swap onnxruntime-gpu for CPU onnxruntime
$hasNvidia = Get-Command nvidia-smi -ErrorAction SilentlyContinue
if (-not $hasNvidia) {
    Write-Host "No NVIDIA GPU detected; configuring CPU onnxruntime..." -ForegroundColor Yellow
    pip uninstall -y onnxruntime-gpu 2>$null
    pip install onnxruntime
}

Write-Host "Downloading FASHN VTON v1.5 weights (~2 GB)..." -ForegroundColor Cyan
python ./fashn-vton-1.5/scripts/download_weights.py --weights-dir ./weights

Write-Host "Setup complete! Start service with: .\.venv\Scripts\uvicorn app:app --host 127.0.0.1 --port 8001" -ForegroundColor Green
