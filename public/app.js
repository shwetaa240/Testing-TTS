const languageSelect = document.querySelector("#language");
const textInput = document.querySelector("#text");
const statusEl = document.querySelector("#status");
const videoEl = document.querySelector("#video");
const metaEl = document.querySelector("#meta");
const form = document.querySelector("#generator-form");
const button = document.querySelector("#generate-btn");
const avatarEngineSelect = document.querySelector("#avatarEngine");

async function loadLanguages() {
  const response = await fetch("/api/languages");
  const data = await response.json();
  languageSelect.innerHTML = "";
  for (const language of data.languages) {
    const option = document.createElement("option");
    option.value = language.id;
    option.textContent = `${language.label}${language.available ? "" : " (zip not found)"}`;
    option.disabled = !language.available;
    languageSelect.appendChild(option);
  }
  statusEl.textContent = "Ready.";
}

function setBusy(isBusy, message) {
  button.disabled = isBusy;
  button.textContent = isBusy ? "Generating..." : "Generate Avatar";
  statusEl.textContent = message;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setBusy(true, "Running local TTS and avatar pipeline...");
  metaEl.textContent = "";

  try {
    const response = await fetch("/text-to-avatar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: textInput.value,
        language: languageSelect.value,
        avatarEngine: avatarEngineSelect.value
      })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }

    videoEl.src = `${data.videoUrl}?t=${Date.now()}`;
    metaEl.textContent = JSON.stringify(data, null, 2);
    statusEl.textContent = data.warnings?.length
      ? `Completed with fallbacks. ${data.warnings.join(" | ")}`
      : "Completed successfully.";
  } catch (error) {
    statusEl.textContent = error.message;
  } finally {
    setBusy(false, statusEl.textContent);
  }
});

loadLanguages().catch((error) => {
  statusEl.textContent = error.message;
});
