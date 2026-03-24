$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

# Update these paths on your machine before running real TTS + lip sync.
# If you only want to launch the web app shell first, you can leave them blank.
$env:PYTHON_BIN = $env:PYTHON_BIN
$env:TTS_PYTHON_BIN = if ($env:TTS_PYTHON_BIN) { $env:TTS_PYTHON_BIN } else { "C:\Users\Sweta\AppData\Local\Programs\Python\Python38\python.exe" }
$env:AVATAR_ENGINE = if ($env:AVATAR_ENGINE) { $env:AVATAR_ENGINE } else { "musetalk" }
$env:AVATAR_PYTHON_BIN = if ($env:AVATAR_PYTHON_BIN) { $env:AVATAR_PYTHON_BIN } else { "C:\Users\Sweta\AppData\Local\Programs\Python\Python310\python.exe" }
$env:WAV2LIP_SCRIPT = $env:WAV2LIP_SCRIPT
$env:WAV2LIP_CHECKPOINT = $env:WAV2LIP_CHECKPOINT
$env:MUSETALK_REPO = if ($env:MUSETALK_REPO) { $env:MUSETALK_REPO } else { "D:\Hackathons\Testingavatar\MuseTalk" }
$env:AVATAR_IMAGE = if ($env:AVATAR_IMAGE) { $env:AVATAR_IMAGE } else { "C:\Users\Sweta\Downloads\female_training.jpg" }
$env:TTS_REFERENCE_AUDIO = $env:TTS_REFERENCE_AUDIO
$env:TTS_GENDER = $env:TTS_GENDER
$env:ALLOW_TTS_FALLBACK = if ($env:ALLOW_TTS_FALLBACK) { $env:ALLOW_TTS_FALLBACK } else { "false" }

Write-Host "Project root: $projectRoot"
Write-Host "General Python: $env:PYTHON_BIN"
Write-Host "TTS Python: $env:TTS_PYTHON_BIN"
Write-Host "Avatar Python: $env:AVATAR_PYTHON_BIN"
Write-Host "Avatar engine: $env:AVATAR_ENGINE"
Write-Host "MuseTalk repo: $env:MUSETALK_REPO"
Write-Host "Avatar image: $env:AVATAR_IMAGE"
Write-Host "Allow TTS fallback tone: $env:ALLOW_TTS_FALLBACK"
Write-Host "Starting app at http://127.0.0.1:3000"
node .\server.mjs
