$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

$avatarPython = if ($env:AVATAR_PYTHON_BIN) {
  $env:AVATAR_PYTHON_BIN
} else {
  "C:\Users\Sweta\AppData\Local\Programs\Python\Python310\python.exe"
}

$musetalkRepo = if ($env:MUSETALK_REPO) {
  $env:MUSETALK_REPO
} else {
  "D:\Hackathons\Testingavatar\MuseTalk"
}

Write-Host "Avatar Python: $avatarPython"
Write-Host "MuseTalk repo: $musetalkRepo"

& $avatarPython --version
& $avatarPython -m ensurepip --upgrade
& $avatarPython -m pip install --upgrade pip
& $avatarPython -m pip install --upgrade setuptools wheel

# Install a Python 3.10-compatible runtime set for MuseTalk inference.
& $avatarPython -m pip install torch torchvision torchaudio
& $avatarPython -m pip install numpy==1.23.5 opencv-python==4.9.0.80 soundfile==0.12.1 transformers==4.39.2 huggingface_hub==0.30.2 librosa==0.11.0 einops==0.8.1 diffusers==0.30.2 accelerate==0.28.0 omegaconf ffmpeg-python moviepy gdown requests "imageio[ffmpeg]" gradio==5.24.0
& $avatarPython -m pip install --no-cache-dir -U openmim
& $avatarPython -m mim install mmengine
& $avatarPython -m mim install "mmcv==2.0.1"
& $avatarPython -m mim install "mmdet==3.1.0"
& $avatarPython -m pip install chumpy --no-build-isolation
& $avatarPython -m mim install "mmpose==1.1.0"

if ($LASTEXITCODE -ne 0) {
  throw "MuseTalk dependency installation failed."
}

Write-Host "MuseTalk environment setup finished with Python 3.10-compatible packages."
