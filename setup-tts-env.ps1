$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

$ttsPython = if ($env:TTS_PYTHON_BIN) {
  $env:TTS_PYTHON_BIN
} else {
  "C:\Users\Sweta\AppData\Local\Programs\Python\Python38\python.exe"
}

$ttsRoot = Join-Path $projectRoot "runtime\marathi\tts-inference\TTS"
$requirements = Join-Path $ttsRoot "requirements.txt"
$monotonicAlignDir = Join-Path $ttsRoot "model\monotonic_align"

Write-Host "Project root: $projectRoot"
Write-Host "TTS Python: $ttsPython"
Write-Host "TTS runtime: $ttsRoot"

& $ttsPython --version
& $ttsPython -m pip install --upgrade pip==24.0
& $ttsPython -m pip install torch torchvision torchaudio

# Install only the inference-critical packages. We intentionally skip the conflicting
# s3prl/fairseq stack because the project patches the speaker encoder to use a
# fallback embedding when those dependencies are unavailable.
& $ttsPython -m pip install scipy==1.10.1 einops==0.6.1 Unidecode==1.1.2 inflect==5.0.2 librosa==0.11.0 pandas==2.0.3 numpy==1.24.4 omegaconf==2.0.6 AMFM_decompy==1.0.11 gradio==4.44.1 gradio_client==1.3.0 grpcio==1.66.1 Cython==0.29.23 tqdm matplotlib==3.7.5

# Optional build step for monotonic_align. Inference patching avoids importing it eagerly,
# but if local build tools are present this keeps the runtime closer to the original package.
if (Test-Path $monotonicAlignDir) {
  try {
    Push-Location $monotonicAlignDir
    & $ttsPython .\setup.py build_ext --inplace
  } catch {
    Write-Host "monotonic_align build skipped or failed. Inference can still work with the lazy-import patch."
  } finally {
    Pop-Location
  }
}

Write-Host "TTS environment setup finished."
