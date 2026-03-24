import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const DEFAULT_AVATAR_PYTHON_BIN = "C:\\Users\\Sweta\\AppData\\Local\\Programs\\Python\\Python310\\python.exe";
const DEFAULT_AVATAR_IMAGE = "C:\\Users\\Sweta\\Downloads\\female_training.jpg";
const DEFAULT_MUSETALK_REPO = "D:\\Hackathons\\Testingavatar\\MuseTalk";

const appPaths = {
  root: __dirname,
  public: path.join(__dirname, "public"),
  models: path.join(__dirname, "models"),
  runtime: path.join(__dirname, "runtime"),
  outputs: path.join(__dirname, "public", "generated"),
  temp: path.join(__dirname, "runtime", "temp"),
  downloads: process.env.MODEL_DOWNLOADS_DIR || path.join(os.homedir(), "Downloads"),
  avatarImage: process.env.AVATAR_IMAGE || DEFAULT_AVATAR_IMAGE || path.join(__dirname, "public", "avatar-placeholder.ppm"),
};

const SUPPORTED_LANGUAGES = {
  punjabi: { label: "Punjabi", zipName: "tts_with_spk_adapt_punjabi_Version_1.zip", checkpoint: "punjabi.pt", folder: "Punjabi", langArg: "punjabi" },
  tamil: { label: "Tamil", zipName: "tts_with_spk_adapt_tamil_Version_1.zip", checkpoint: "tamil.pt", folder: "Tamil", langArg: "tamil" },
  malayalam: { label: "Malayalam", zipName: "tts_with_spk_adapt_malayalam_Version_1.zip", checkpoint: "malayalam.pt", folder: "Malayalam", langArg: "malayalam" },
  marathi: { label: "Marathi", zipName: "tts_with_spk_adapt_marathi_Version_1.zip", checkpoint: "marathi.pt", folder: "Marathi", langArg: "marathi" },
  bengali: { label: "Bengali", zipName: "tts_with_spk_adapt_bengali_Version_1.zip", checkpoint: "bengali.pt", folder: "Bengali", langArg: "bengali" },
  gujarati: { label: "Gujarati", zipName: "tts_with_spk_adapt_gujrati_Version_1.zip", checkpoint: "gujrati.pt", folder: "Gujrati", langArg: "gujarati" }
};

function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data, null, 2));
}

function text(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function ensureDirectories() {
  await Promise.all([
    fs.mkdir(appPaths.public, { recursive: true }),
    fs.mkdir(appPaths.models, { recursive: true }),
    fs.mkdir(appPaths.runtime, { recursive: true }),
    fs.mkdir(appPaths.outputs, { recursive: true }),
    fs.mkdir(appPaths.temp, { recursive: true }),
  ]);
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
      ...options,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      reject(new Error(`${command} ${args.join(" ")} failed with code ${code}\n${stderr || stdout}`));
    });
  });
}

async function ensurePlaceholderAvatar() {
  if (await exists(appPaths.avatarImage)) {
    return;
  }
  const ppm = [
    "P3",
    "4 4",
    "255",
    "248 236 209   248 236 209   38 70 83   38 70 83",
    "248 236 209   248 236 209   38 70 83   38 70 83",
    "222 145 92   222 145 92   246 202 102 246 202 102",
    "222 145 92   222 145 92   246 202 102 246 202 102"
  ].join("\n");
  await fs.writeFile(appPaths.avatarImage, ppm, "utf8");
}

function normalizeLanguage(language) {
  return String(language || "").trim().toLowerCase();
}

async function detectModelStatus(languageKey) {
  const config = SUPPORTED_LANGUAGES[languageKey];
  if (!config) {
    return { available: false, reason: "Unsupported language" };
  }
  const zipPath = path.join(appPaths.downloads, config.zipName);
  const extractedDir = path.join(appPaths.models, languageKey);
  return {
    available: await exists(zipPath) || await exists(extractedDir),
    zipPath,
    extractedDir,
    config,
  };
}

async function extractLanguageAssets(languageKey) {
  const status = await detectModelStatus(languageKey);
  if (!status.available) {
    throw new Error(`Local model zip not found for ${languageKey}. Expected ${status.zipPath}`);
  }

  const { zipPath, extractedDir, config } = status;
  const sourceFolder = path.join(extractedDir, config.folder);
  if (!(await exists(sourceFolder))) {
    await fs.mkdir(extractedDir, { recursive: true });
    await runCommand("powershell", [
      "-NoProfile",
      "-Command",
      `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractedDir.replace(/'/g, "''")}' -Force`
    ]);
  }

  const tarPath = path.join(sourceFolder, "tts-inference.tar");
  const ttsRoot = path.join(appPaths.runtime, languageKey, "tts-inference");
  const ttsAppDir = path.join(ttsRoot, "TTS");

  if (!(await exists(ttsAppDir))) {
    await fs.mkdir(path.dirname(ttsRoot), { recursive: true });
    await runCommand("tar", ["-xf", tarPath, "-C", path.dirname(ttsRoot)]);
  }

  const checkptsDir = path.join(ttsAppDir, "checkpts");
  const spkDir = path.join(ttsAppDir, "spk_encoder");
  const resourcesDir = path.join(ttsAppDir, "resources", "filelists");
  await Promise.all([
    fs.mkdir(checkptsDir, { recursive: true }),
    fs.mkdir(spkDir, { recursive: true }),
    fs.mkdir(resourcesDir, { recursive: true }),
  ]);

  const checkpointName = config.checkpoint;
  const checkpointSrc = path.join(sourceFolder, checkpointName);
  const hifiganSrc = path.join(sourceFolder, "hifigan.pt");
  const speakerEncoderSrc = path.join(sourceFolder, "speaker_encoder.pt");
  const checkpointDest = path.join(ttsAppDir, "logs", "tts.pt");
  const hifiganDest = path.join(checkptsDir, "hifigan.pt");
  const speakerEncoderDest = path.join(spkDir, "speaker_encoder.pt");

  await fs.mkdir(path.dirname(checkpointDest), { recursive: true });

  if (!(await exists(checkpointDest))) {
    await fs.copyFile(checkpointSrc, checkpointDest);
  }
  if (!(await exists(hifiganDest))) {
    await fs.copyFile(hifiganSrc, hifiganDest);
  }
  if (!(await exists(speakerEncoderDest))) {
    await fs.copyFile(speakerEncoderSrc, speakerEncoderDest);
  }

  await patchTtsRuntime(ttsAppDir);

  return {
    languageKey,
    config,
    ttsRoot,
    ttsAppDir,
    inferenceScript: path.join(ttsAppDir, "inference.py"),
    checkpointPath: checkpointDest,
  };
}

async function patchTtsRuntime(ttsAppDir) {
  const speakerEncoderPath = path.join(ttsAppDir, "speaker_encoder.py");
  const ttsModelPath = path.join(ttsAppDir, "model", "tts.py");
  const inferencePath = path.join(ttsAppDir, "inference.py");

  if (await exists(speakerEncoderPath)) {
    let speakerEncoderCode = await fs.readFile(speakerEncoderPath, "utf8");
    if (!speakerEncoderCode.includes("self.use_fallback")) {
      speakerEncoderCode = `import json
import torch
import torchaudio

try:
    from spk_encoder.speaker_encoder.ecapa_tdnn import ECAPA_TDNN_SMALL
except Exception:
    ECAPA_TDNN_SMALL = None

from spk_encoder.util import HParams


class SpeakerEncoder:
    def __init__(self, speaker_encoder_path, config_path):
        with open(config_path, "r") as f:
            data = f.read()
        config = json.loads(data)
        self.hps = HParams(**config)
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.embedding_dim = 256
        self.use_fallback = False

        print("Initializing Speaker Encoder...")

        if ECAPA_TDNN_SMALL is None:
            print("Speaker encoder dependencies unavailable. Using fallback speaker embedding.")
            self.use_fallback = True
            self.spk_embedder = None
            return

        try:
            self.spk_embedder = ECAPA_TDNN_SMALL(feat_dim=1024, feat_type="wavlm_large", config_path=None)
            state_dict = torch.load(speaker_encoder_path, map_location=lambda storage, loc: storage)
            self.spk_embedder.load_state_dict(state_dict["model"], strict=False)
            self.spk_embedder = self.spk_embedder.to(self.device).eval()
        except Exception as exc:
            print(f"Speaker encoder init failed: {exc}")
            print("Using fallback speaker embedding instead.")
            self.use_fallback = True
            self.spk_embedder = None

    def get_spk_embd(self, audio, sr):
        if self.use_fallback or self.spk_embedder is None:
            return torch.zeros(self.embedding_dim, device=self.device)

        if sr != 16000:
            resample_fn = torchaudio.transforms.Resample(sr, 16000).to(self.device)
            audio = resample_fn(audio.to(self.device))
        else:
            audio = audio.to(self.device)

        spk_emb = self.spk_embedder(audio)
        spk_emb = spk_emb / spk_emb.norm()
        return spk_emb
`;
      await fs.writeFile(speakerEncoderPath, speakerEncoderCode, "utf8");
    }
  }

  if (await exists(ttsModelPath)) {
    let ttsModelCode = await fs.readFile(ttsModelPath, "utf8");
    if (ttsModelCode.includes("from model import monotonic_align")) {
      ttsModelCode = ttsModelCode.replace("from model import monotonic_align\n", "");
      ttsModelCode = ttsModelCode.replace(
        "        with torch.no_grad(): \n            const = -0.5 * math.log(2 * math.pi) * self.n_feats\n",
        "        from model import monotonic_align\n\n        with torch.no_grad(): \n            const = -0.5 * math.log(2 * math.pi) * self.n_feats\n"
      );
      await fs.writeFile(ttsModelPath, ttsModelCode, "utf8");
    }
  }

  if (await exists(inferencePath)) {
    let inferenceCode = await fs.readFile(inferencePath, "utf8");
    if (!inferenceCode.includes("sys.stdout.reconfigure")) {
      inferenceCode = inferenceCode.replace(
        "import os\nimport sys\nimport argparse\n",
        "import os\nimport sys\nimport argparse\n\nif hasattr(sys.stdout, 'reconfigure'):\n    sys.stdout.reconfigure(encoding='utf-8', errors='replace')\nif hasattr(sys.stderr, 'reconfigure'):\n    sys.stderr.reconfigure(encoding='utf-8', errors='replace')\n"
      );
      inferenceCode = inferenceCode.replace(
        "        print(f\"Processing [{idx+1}/{len(lines)}]: {line}\")\n",
        "        safe_line = line.encode('utf-8', errors='replace').decode('utf-8', errors='replace')\n        print(f\"Processing [{idx+1}/{len(lines)}]: {safe_line}\")\n"
      );
      await fs.writeFile(inferencePath, inferenceCode, 'utf8');
    }
  }
}

async function generateStaticSpeechVideo(audioPath, videoPath, languageLabel, textValue) {
  const drawtext = `Multilingual TTS Demo - ${languageLabel}`.replace(/:/g, "\\:");
  const subtitle = textValue.slice(0, 80).replace(/:/g, "\\:").replace(/'/g, "\\'");
  await runCommand("ffmpeg", [
    "-y",
    "-loop", "1",
    "-i", appPaths.avatarImage,
    "-i", audioPath,
    "-vf", `scale=768:768,drawtext=text='${drawtext}':fontcolor=white:fontsize=28:x=(w-text_w)/2:y=40,drawtext=text='${subtitle}':fontcolor=white:fontsize=22:x=(w-text_w)/2:y=h-70`,
    "-c:v", "libx264",
    "-tune", "stillimage",
    "-c:a", "aac",
    "-b:a", "192k",
    "-pix_fmt", "yuv420p",
    "-shortest",
    videoPath
  ]);
}

function resolvePythonCommand() {
  return process.env.TTS_PYTHON_BIN || process.env.PYTHON_BIN || null;
}

function shouldAllowTtsFallback() {
  return String(process.env.ALLOW_TTS_FALLBACK || "").toLowerCase() === "true";
}

async function getPythonVersionInfo(pythonBin) {
  if (!pythonBin) {
    return null;
  }
  try {
    const { stdout, stderr } = await runCommand(pythonBin, ["--version"]);
    return (stdout || stderr).trim();
  } catch (error) {
    return `Unable to run Python: ${error.message}`;
  }
}

async function generateSpeechWithLocalModels({ languageKey, textValue, requestId }) {
  const pythonBin = resolvePythonCommand();
  const runtime = await extractLanguageAssets(languageKey);
  const outputAudioDir = path.join(appPaths.outputs, requestId);
  await fs.mkdir(outputAudioDir, { recursive: true });

  const synthesisFile = path.join(runtime.ttsAppDir, "resources", "filelists", `${requestId}.txt`);
  const referenceAudio = process.env.TTS_REFERENCE_AUDIO || path.join(runtime.ttsAppDir, "abhi_voice.wav");
  const wavPath = path.join(outputAudioDir, "output.wav");
  await fs.writeFile(synthesisFile, `${textValue}\n`, "utf8");

  if (!pythonBin) {
    throw new Error("Python runtime not configured. Set PYTHON_BIN to run local TTS inference.");
  }

  const pythonVersion = await getPythonVersionInfo(pythonBin);
  if (pythonVersion && /Python 3\.(9|10|11|12|13)/i.test(pythonVersion)) {
    throw new Error(`TTS requires an older environment than ${pythonVersion}. These bundled Grad-TTS files are written for Python 3.8-style dependencies.`);
  }

  await runCommand(pythonBin, [
    runtime.inferenceScript,
    "--checkpoint", runtime.checkpointPath,
    "--audio", referenceAudio,
    "--file", synthesisFile,
    "--log_dir", outputAudioDir,
    "--language", runtime.config.langArg,
    "--gender", process.env.TTS_GENDER || "female"
  ], {
    cwd: runtime.ttsAppDir,
    env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" }
  });

  const generatedAudio = path.join(outputAudioDir, `${runtime.config.langArg}_${process.env.TTS_GENDER || "female"}_1.wav`);
  if (await exists(generatedAudio)) {
    await fs.copyFile(generatedAudio, wavPath);
  } else if (!(await exists(wavPath))) {
    throw new Error(`TTS completed but expected audio was not found at ${generatedAudio}`);
  }

  return { audioPath: wavPath, mode: "local-models" };
}

async function generateToneFallback({ requestId }) {
  const outputAudioDir = path.join(appPaths.outputs, requestId);
  await fs.mkdir(outputAudioDir, { recursive: true });
  const wavPath = path.join(outputAudioDir, "output.wav");
  await runCommand("ffmpeg", [
    "-y",
    "-f", "lavfi",
    "-i", "sine=frequency=440:duration=2.5",
    "-ar", "22050",
    wavPath
  ]);
  return { audioPath: wavPath, mode: "fallback-tone" };
}

async function runAvatarPipeline({ audioPath, requestId, languageLabel, textValue, avatarEngine }) {
  const videoPath = path.join(appPaths.outputs, requestId, "avatar.mp4");
  const avatarMode = (avatarEngine || process.env.AVATAR_ENGINE || "static").toLowerCase();

  if (avatarMode === "musetalk") {
    const pythonBin = process.env.AVATAR_PYTHON_BIN || process.env.PYTHON_BIN || DEFAULT_AVATAR_PYTHON_BIN || null;
    const museTalkRepo = process.env.MUSETALK_REPO || DEFAULT_MUSETALK_REPO;
    const inferenceConfig = path.join(appPaths.outputs, requestId, "musetalk-task.yaml");
    const resultDir = path.join(appPaths.outputs, requestId, "musetalk-results");
    const configText = [
      "task_0:",
      `  video_path: "${appPaths.avatarImage.replace(/\\/g, "/")}"`,
      `  audio_path: "${audioPath.replace(/\\/g, "/")}"`
    ].join("\n");

    if (!pythonBin || !museTalkRepo) {
      throw new Error("MuseTalk mode requires a Python runtime and MUSETALK_REPO path.");
    }

    await fs.mkdir(resultDir, { recursive: true });
    await fs.writeFile(inferenceConfig, `${configText}\n`, "utf8");

    await runCommand(pythonBin, [
      "-m", "scripts.inference",
      "--inference_config", inferenceConfig,
      "--result_dir", resultDir,
      "--unet_model_path", path.join(museTalkRepo, "models", "musetalkV15", "unet.pth"),
      "--unet_config", path.join(museTalkRepo, "models", "musetalkV15", "musetalk.json"),
      "--whisper_dir", path.join(museTalkRepo, "models", "whisper"),
      "--version", "v15",
      "--output_vid_name", "avatar.mp4"
    ], {
      cwd: museTalkRepo,
      env: { ...process.env }
    });

    const museTalkVideo = path.join(resultDir, "v15", "avatar.mp4");
    if (!(await exists(museTalkVideo))) {
      throw new Error(`MuseTalk finished but output video was not found at ${museTalkVideo}`);
    }
    await fs.copyFile(museTalkVideo, videoPath);
    return { videoPath, avatarMode: "musetalk" };
  }

  if (avatarMode === "wav2lip") {
    const pythonBin = process.env.AVATAR_PYTHON_BIN || process.env.PYTHON_BIN || DEFAULT_AVATAR_PYTHON_BIN || null;
    const wav2lipScript = process.env.WAV2LIP_SCRIPT;
    const wav2lipCheckpoint = process.env.WAV2LIP_CHECKPOINT;
    const faceImage = process.env.AVATAR_IMAGE || appPaths.avatarImage;
    if (!pythonBin || !wav2lipScript || !wav2lipCheckpoint) {
      throw new Error("Wav2Lip mode requires AVATAR_PYTHON_BIN/PYTHON_BIN, WAV2LIP_SCRIPT, and WAV2LIP_CHECKPOINT.");
    }
    await runCommand(pythonBin, [
      wav2lipScript,
      "--face", faceImage,
      "--audio", audioPath,
      "--checkpoint_path", wav2lipCheckpoint,
      "--outfile", videoPath
    ], { cwd: path.dirname(wav2lipScript), env: { ...process.env } });
    return { videoPath, avatarMode: "wav2lip" };
  }

  if (avatarMode === "custom") {
    const template = process.env.AVATAR_COMMAND_TEMPLATE;
    if (!template) {
      throw new Error("Custom avatar mode requires AVATAR_COMMAND_TEMPLATE.");
    }
    const commandText = template
      .replaceAll("{audio}", audioPath)
      .replaceAll("{image}", appPaths.avatarImage)
      .replaceAll("{output}", videoPath);
    await runCommand("powershell", ["-NoProfile", "-Command", commandText], { env: { ...process.env } });
    return { videoPath, avatarMode: "custom" };
  }

  await generateStaticSpeechVideo(audioPath, videoPath, languageLabel, textValue);
  return { videoPath, avatarMode: "static" };
}

async function parseBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) {
    return {};
  }
  return JSON.parse(raw);
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html": return "text/html; charset=utf-8";
    case ".css": return "text/css; charset=utf-8";
    case ".js": return "application/javascript; charset=utf-8";
    case ".json": return "application/json; charset=utf-8";
    case ".png": return "image/png";
    case ".ppm": return "image/x-portable-pixmap";
    case ".wav": return "audio/wav";
    case ".mp4": return "video/mp4";
    default: return "application/octet-stream";
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path.normalize(requested).replace(/^[/\\]+/, "").replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(appPaths.public, safePath);
  if (!filePath.startsWith(appPaths.public)) {
    text(res, 403, "Forbidden");
    return true;
  }
  if (!(await exists(filePath))) {
    return false;
  }
  const data = await fs.readFile(filePath);
  res.writeHead(200, { "Content-Type": getMimeType(filePath) });
  res.end(data);
  return true;
}

async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/api/languages") {
    const items = await Promise.all(
      Object.entries(SUPPORTED_LANGUAGES).map(async ([key, config]) => {
        const status = await detectModelStatus(key);
        return {
          id: key,
          label: config.label,
          available: status.available,
          localZip: status.zipPath
        };
      })
    );
    json(res, 200, { languages: items });
    return true;
  }

  if (req.method === "POST" && url.pathname === "/text-to-avatar") {
    try {
      const body = await parseBody(req);
      const textValue = String(body.text || "").trim();
      const languageKey = normalizeLanguage(body.language);

      if (!textValue) {
        json(res, 400, { error: "Text is required." });
        return true;
      }
      if (!SUPPORTED_LANGUAGES[languageKey]) {
        json(res, 400, { error: `Unsupported language: ${languageKey}` });
        return true;
      }

      const requestId = createId();
      let ttsResult;
      let warnings = [];
      const requestedAvatarEngine = (body.avatarEngine || process.env.AVATAR_ENGINE || "static").toLowerCase();

      try {
        ttsResult = await generateSpeechWithLocalModels({ languageKey, textValue, requestId });
      } catch (error) {
        if (!shouldAllowTtsFallback()) {
          json(res, 500, {
            error: error.message,
            hint: "Real TTS did not run, so no spoken audio was produced. Install/use a Python 3.8 TTS environment and required model dependencies, or explicitly set ALLOW_TTS_FALLBACK=true if you want the demo beep fallback."
          });
          return true;
        }
        warnings.push(error.message);
        warnings.push("Real TTS failed, so the app used a fallback tone instead of speech.");
        ttsResult = await generateToneFallback({ requestId });
      }

      let avatarResult;
      try {
        avatarResult = await runAvatarPipeline({
          audioPath: ttsResult.audioPath,
          requestId,
          languageLabel: SUPPORTED_LANGUAGES[languageKey].label,
          textValue,
          avatarEngine: requestedAvatarEngine
        });
      } catch (error) {
        warnings.push(error.message);
        const fallbackPath = path.join(appPaths.outputs, requestId, "avatar.mp4");
        await generateStaticSpeechVideo(ttsResult.audioPath, fallbackPath, SUPPORTED_LANGUAGES[languageKey].label, textValue);
        avatarResult = { videoPath: fallbackPath, avatarMode: "static-fallback" };
      }

      json(res, 200, {
        requestId,
        language: languageKey,
        requestedAvatarEngine,
        audioUrl: `/generated/${requestId}/output.wav`,
        videoUrl: `/generated/${requestId}/avatar.mp4`,
        ttsMode: ttsResult.mode,
        avatarMode: avatarResult.avatarMode,
        warnings
      });
    } catch (error) {
      json(res, 500, { error: error.message });
    }
    return true;
  }

  return false;
}

await ensureDirectories();
await ensurePlaceholderAvatar();

const server = createServer(async (req, res) => {
  try {
    if (await handleApi(req, res)) {
      return;
    }
    if (await serveStatic(req, res)) {
      return;
    }
    text(res, 404, "Not found");
  } catch (error) {
    json(res, 500, { error: error.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
