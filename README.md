# Multilingual TTS Avatar Demo

This project creates a simple local-first pipeline:

`Text -> language selection -> local TTS model -> WAV -> avatar video`

It uses your downloaded model archives from `C:\Users\Sweta\Downloads` and serves a lightweight frontend plus backend API from a single Node process.

## What works now

- Discovers local language model zips for Punjabi, Tamil, Malayalam, Marathi, Bengali, and Gujarati.
- Exposes `POST /text-to-avatar`.
- Extracts the selected model archive into [`models`](C:\Users\Sweta\OneDrive\Documents\New project\models) and prepares the bundled `tts-inference` runtime under [`runtime`](C:\Users\Sweta\OneDrive\Documents\New project\runtime).
- Generates an output audio/video artifact in [`public/generated`](C:\Users\Sweta\OneDrive\Documents\New project\public\generated).
- Supports a real local lip-sync path through Wav2Lip if you configure it.

## Current machine constraint

This environment does not have a Python runtime installed, and there is no existing MuseTalk/Wav2Lip repo in this workspace. Because of that, the app is built to:

- use your real local model files as soon as `PYTHON_BIN` is configured,
- use Wav2Lip as soon as `WAV2LIP_SCRIPT` and `WAV2LIP_CHECKPOINT` are configured,
- fall back to a placeholder tone plus a static video when those runtimes are missing, instead of crashing.

That means the web app runs immediately, but true TTS speech generation and true lip synchronization require the local Python/avatar runtime setup below.

## Run

```powershell
npm start
```

Then open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## API

### `POST /text-to-avatar`

```json
{
  "text": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ",
  "language": "punjabi"
}
```

Response:

```json
{
  "requestId": "1742745600000-ab12cd",
  "language": "punjabi",
  "audioUrl": "/generated/1742745600000-ab12cd/output.wav",
  "videoUrl": "/generated/1742745600000-ab12cd/avatar.mp4",
  "ttsMode": "local-models",
  "avatarMode": "wav2lip",
  "warnings": []
}
```

## Real local TTS setup

Install Python first, then point the app at it:

```powershell
$env:PYTHON_BIN="C:\Path\To\python.exe"
```

The bundled model archive README expects Python 3.8 and a PyTorch-based environment. The app will call the extracted `inference.py` directly using:

- the language checkpoint from your zip
- the bundled `abhi_voice.wav` as reference speaker audio unless you override it
- a UTF-8 synthesis file for the input text

Optional overrides:

```powershell
$env:TTS_REFERENCE_AUDIO="C:\path\to\reference.wav"
$env:TTS_GENDER="female"
```

Important:

- These bundled TTS assets are not English-to-language translators.
- Enter the text in the same language you selected.
- Example: for Punjabi, enter Punjabi text such as `ਸਤ ਸ੍ਰੀ ਅਕਾਲ`.
- If you type English text and choose Punjabi, the model will not automatically translate it into Punjabi speech.

Also note:

- The bundled TTS inference package is built around older Grad-TTS dependencies and typically needs a Python 3.8 environment.
- Your current Python 3.12 is suitable for MuseTalk but is likely incompatible with this TTS bundle.
- Use a separate `TTS_PYTHON_BIN` that points to a Python 3.8 environment.
- The app now stops and shows a real TTS error instead of silently generating a beep.

## Real lip-sync setup with Wav2Lip

If you already have a local Wav2Lip repo, set:

```powershell
$env:AVATAR_ENGINE="wav2lip"
$env:AVATAR_PYTHON_BIN="C:\Path\To\python.exe"
$env:WAV2LIP_SCRIPT="C:\path\to\Wav2Lip\inference.py"
$env:WAV2LIP_CHECKPOINT="C:\path\to\wav2lip_gan.pth"
$env:AVATAR_IMAGE="C:\path\to\avatar.png"
```

Then `POST /text-to-avatar` will run:

1. local TTS
2. Wav2Lip lip-sync generation
3. return the generated avatar video

## MuseTalk setup

This project is now prewired for your local MuseTalk repo:

- Python: `C:\Users\Sweta\AppData\Local\Programs\Python\Python310\python.exe`
- MuseTalk repo: `D:\Hackathons\Testingavatar\MuseTalk`
- Avatar image: `C:\Users\Sweta\Downloads\female_training.jpg`

To launch with those defaults:

```powershell
cd "C:\Users\Sweta\OneDrive\Documents\New project"
.\run-demo.ps1
```

In the UI, choose `MuseTalk` as the avatar engine.

If MuseTalk fails with missing Python modules in the avatar runtime, install them with:

```powershell
cd "C:\Users\Sweta\OneDrive\Documents\New project"
.\setup-musetalk-env.ps1
```

## TTS environment bootstrap

After the first request extracts a language runtime under [`runtime`](C:\Users\Sweta\OneDrive\Documents\New project\runtime),
set up the Python 3.8 TTS environment with:

```powershell
cd "C:\Users\Sweta\OneDrive\Documents\New project"
.\setup-tts-env.ps1
```

This installs the bundled Grad-TTS dependencies into `TTS_PYTHON_BIN` and applies the project runtime patches for:

- Windows/CPU-safe speaker encoder device handling
- lazy import of `monotonic_align` during inference
- fallback speaker embedding when `s3prl/fairseq` are unavailable

## Files

- Frontend: [`public/index.html`](C:\Users\Sweta\OneDrive\Documents\New project\public\index.html)
- Backend: [`server.mjs`](C:\Users\Sweta\OneDrive\Documents\New project\server.mjs)
- Output directory: [`public/generated`](C:\Users\Sweta\OneDrive\Documents\New project\public\generated)
