const canvas = document.getElementById("editorCanvas");
const ctx = canvas.getContext("2d");

const mainImageUpload = document.getElementById("mainImageUpload");
const layerImageUpload = document.getElementById("layerImageUpload");
const layerLibrary = document.getElementById("layerLibrary");

const backgroundColor = document.getElementById("backgroundColor");
const applyBackgroundBtn = document.getElementById("applyBackgroundBtn");
const transparentBackgroundBtn = document.getElementById("transparentBackgroundBtn");

const brightness = document.getElementById("brightness");
const contrast = document.getElementById("contrast");
const saturation = document.getElementById("saturation");
const grayscale = document.getElementById("grayscale");

const brightnessValue = document.getElementById("brightnessValue");
const contrastValue = document.getElementById("contrastValue");
const saturationValue = document.getElementById("saturationValue");
const grayscaleValue = document.getElementById("grayscaleValue");

const textInput = document.getElementById("textInput");
const textColor = document.getElementById("textColor");
const textSize = document.getElementById("textSize");
const textSizeValue = document.getElementById("textSizeValue");
const emojiSelect = document.getElementById("emojiSelect");
const memeStyle = document.getElementById("memeStyle");
const fileNameInput = document.getElementById("fileNameInput");

const addTextBtn = document.getElementById("addTextBtn");
const addEmojiBtn = document.getElementById("addEmojiBtn");
const generateMemeBtn = document.getElementById("generateMemeBtn");
const duplicateLayerBtn = document.getElementById("duplicateLayerBtn");
const deleteLayerBtn = document.getElementById("deleteLayerBtn");
const bringForwardBtn = document.getElementById("bringForwardBtn");
const sendBackwardBtn = document.getElementById("sendBackwardBtn");
const undoBtn = document.getElementById("undoBtn");
const downloadBtn = document.getElementById("downloadBtn");
const downloadBtnPanel = document.getElementById("downloadBtnPanel");
const resetBtn = document.getElementById("resetBtn");
const removeMainBgBtn = document.getElementById("removeMainBgBtn");
const removeSelectedBgBtn = document.getElementById("removeSelectedBgBtn");

const statusPill = document.getElementById("statusPill");
const statusText = document.getElementById("statusText");
const selectedInfo = document.getElementById("selectedInfo");

let mainImage = null;
let layerSources = [];
let layers = [];
let selectedLayer = null;

let mode = null;
let dragOffset = { x: 0, y: 0 };
let startRotation = 0;
let startAngle = 0;
let startWidth = 0;
let startHeight = 0;

let removeBackgroundFunction = null;
let historyStack = [];
let layerClipboard = null;
let canvasBackground = null;

const filters = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0
};

function hasProjectBase() {
  return mainImage || canvasBackground;
}

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function cloneMainImageData(image) {
  if (!image) return null;

  return {
    id: image.id,
    file: image.file,
    src: image.src,
    imageElement: image.imageElement,
    name: image.name
  };
}

function cloneLayerData(layer) {
  if (!layer) return null;
  return { ...layer };
}

function createSnapshot() {
  return {
    mainImage: cloneMainImageData(mainImage),
    layerSources: layerSources.map(source => ({ ...source })),
    layers: layers.map(layer => cloneLayerData(layer)),
    selectedLayerId: selectedLayer ? selectedLayer.id : null,
    filters: { ...filters },
    canvasBackground: canvasBackground,
    statusText: statusText.textContent,
    statusPill: statusPill.textContent
  };
}

function restoreSnapshot(snapshot) {
  if (!snapshot) return;

  mainImage = snapshot.mainImage ? cloneMainImageData(snapshot.mainImage) : null;
  layerSources = snapshot.layerSources.map(source => ({ ...source }));
  layers = snapshot.layers.map(layer => cloneLayerData(layer));
  selectedLayer = layers.find(layer => layer.id === snapshot.selectedLayerId) || null;

  filters.brightness = snapshot.filters.brightness;
  filters.contrast = snapshot.filters.contrast;
  filters.saturation = snapshot.filters.saturation;
  filters.grayscale = snapshot.filters.grayscale;

  canvasBackground = snapshot.canvasBackground || null;

  brightness.value = filters.brightness;
  contrast.value = filters.contrast;
  saturation.value = filters.saturation;
  grayscale.value = filters.grayscale;

  statusText.textContent = snapshot.statusText;
  statusPill.textContent = snapshot.statusPill;

  updateLabels();
  updateSelectedInfo();
  renderLayerLibrary();
  drawCanvas();
}

function saveHistory() {
  historyStack.push(createSnapshot());

  if (historyStack.length > 50) {
    historyStack.shift();
  }
}

function undoLastAction() {
  if (historyStack.length === 0) {
    alert("Nie je čo vrátiť späť.");
    return;
  }

  const previous = historyStack.pop();
  restoreSnapshot(previous);
}

function drawPlaceholder() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#e0f2fe");
  gradient.addColorStop(1, "#f8fafc");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 44px Inter, Arial";
  ctx.fillText("Atelier Creator", canvas.width / 2, canvas.height / 2 - 40);

  ctx.fillStyle = "#475569";
  ctx.font = "22px Inter, Arial";
  ctx.fillText("Nahraj hlavný obrázok alebo nastav farebné pozadie", canvas.width / 2, canvas.height / 2 + 10);

  ctx.font = "58px Arial";
  ctx.fillText("🖼️ ✨ 🎨", canvas.width / 2, canvas.height / 2 + 90);
}

function loadImageFromSrc(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Obrázok sa nepodarilo načítať."));

    image.src = src;
  });
}

function drawImageContain(image) {
  const canvasRatio = canvas.width / canvas.height;
  const imageRatio = image.width / image.height;

  let width;
  let height;
  let x;
  let y;

  if (imageRatio > canvasRatio) {
    width = canvas.width;
    height = width / imageRatio;
    x = 0;
    y = (canvas.height - height) / 2;
  } else {
    height = canvas.height;
    width = height * imageRatio;
    x = (canvas.width - width) / 2;
    y = 0;
  }

  ctx.drawImage(image, x, y, width, height);
}

function getFilterString() {
  return `
    brightness(${filters.brightness}%)
    contrast(${filters.contrast}%)
    saturate(${filters.saturation}%)
    grayscale(${filters.grayscale}%)
  `;
}

function drawLayer(layer) {
  ctx.save();
  ctx.translate(layer.x, layer.y);
  ctx.rotate(layer.rotation || 0);

  if (layer.type === "image") {
    ctx.drawImage(layer.imageElement, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
  }

  if (layer.type === "text" || layer.type === "emoji") {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${layer.size}px Inter, Arial`;
    ctx.fillStyle = layer.color;
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    ctx.fillText(layer.content, 0, 0);
  }

  if (layer.type === "meme") {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${layer.size}px Impact, Arial Black, Arial`;
    ctx.lineWidth = Math.max(5, layer.size / 8);
    ctx.strokeStyle = "#000000";
    ctx.fillStyle = "#ffffff";
    ctx.strokeText(layer.content, 0, 0);
    ctx.fillText(layer.content, 0, 0);
  }

  ctx.restore();
}

function getLayerBounds(layer) {
  if (layer.type === "image") {
    return {
      width: layer.width,
      height: layer.height
    };
  }

  ctx.save();

  if (layer.type === "meme") {
    ctx.font = `900 ${layer.size}px Impact, Arial Black, Arial`;
  } else {
    ctx.font = `bold ${layer.size}px Inter, Arial`;
  }

  const width = ctx.measureText(layer.content).width + 30;
  ctx.restore();

  return {
    width,
    height: layer.size + 30
  };
}

function drawSelection(layer) {
  if (!layer) return;

  const bounds = getLayerBounds(layer);
  const w = bounds.width;
  const h = bounds.height;

  ctx.save();
  ctx.translate(layer.x, layer.y);
  ctx.rotate(layer.rotation || 0);

  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.setLineDash([]);

  ctx.fillStyle = "#22d3ee";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -h / 2 - 42, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.lineTo(0, -h / 2 - 42);
  ctx.stroke();

  ctx.restore();
}

function drawCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!mainImage && !canvasBackground) {
    drawPlaceholder();
    return;
  }

  if (canvasBackground) {
    ctx.fillStyle = canvasBackground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  if (mainImage) {
    ctx.filter = getFilterString();
    drawImageContain(mainImage.imageElement);
    ctx.filter = "none";
  }

  layers.forEach(drawLayer);
  drawSelection(selectedLayer);
}

function updateLabels() {
  brightnessValue.textContent = `${brightness.value}%`;
  contrastValue.textContent = `${contrast.value}%`;
  saturationValue.textContent = `${saturation.value}%`;
  grayscaleValue.textContent = `${grayscale.value}%`;
  textSizeValue.textContent = `${textSize.value}px`;
}

function updateSelectedInfo() {
  if (!selectedLayer) {
    selectedInfo.textContent = "Nie je vybraná žiadna vrstva.";
    return;
  }

  if (selectedLayer.type === "image") {
    selectedInfo.textContent = `Vybraná obrázková vrstva: ${selectedLayer.name || "vrstva"}`;
  } else if (selectedLayer.type === "text") {
    selectedInfo.textContent = "Vybraná textová vrstva.";
  } else if (selectedLayer.type === "emoji") {
    selectedInfo.textContent = "Vybraná emoji vrstva.";
  } else if (selectedLayer.type === "meme") {
    selectedInfo.textContent = "Vybraná meme textová vrstva.";
  }
}

function getMousePosition(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height)
  };
}

function rotatePointToLayer(mouse, layer) {
  const dx = mouse.x - layer.x;
  const dy = mouse.y - layer.y;

  const cos = Math.cos(-(layer.rotation || 0));
  const sin = Math.sin(-(layer.rotation || 0));

  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos
  };
}

function hitTestLayer(mouse, layer) {
  const local = rotatePointToLayer(mouse, layer);
  const bounds = getLayerBounds(layer);

  return (
    local.x >= -bounds.width / 2 &&
    local.x <= bounds.width / 2 &&
    local.y >= -bounds.height / 2 &&
    local.y <= bounds.height / 2
  );
}

function hitTestResizeHandle(mouse, layer) {
  const local = rotatePointToLayer(mouse, layer);
  const bounds = getLayerBounds(layer);

  return Math.hypot(local.x - bounds.width / 2, local.y - bounds.height / 2) < 18;
}

function hitTestRotateHandle(mouse, layer) {
  const local = rotatePointToLayer(mouse, layer);
  const bounds = getLayerBounds(layer);

  return Math.hypot(local.x, local.y - (-bounds.height / 2 - 42)) < 18;
}

function selectTopLayer(mouse) {
  selectedLayer = null;

  for (let i = layers.length - 1; i >= 0; i--) {
    if (hitTestLayer(mouse, layers[i])) {
      selectedLayer = layers[i];
      break;
    }
  }

  updateSelectedInfo();
}

async function loadRemoveBackgroundLibrary() {
  if (removeBackgroundFunction) return removeBackgroundFunction;

  statusPill.textContent = "Načítavam AI model...";
  const module = await import("https://cdn.jsdelivr.net/npm/@imgly/background-removal/+esm");
  removeBackgroundFunction = module.removeBackground;

  return removeBackgroundFunction;
}

async function removeBackgroundFromTarget(target) {
  if (!target || !target.file) {
    alert("Nie je dostupný obrázok na odstránenie pozadia.");
    return;
  }

  try {
    saveHistory();

    statusPill.textContent = "AI odstraňuje pozadie...";
    removeMainBgBtn.disabled = true;
    removeSelectedBgBtn.disabled = true;

    const removeBackground = await loadRemoveBackgroundLibrary();
    const resultBlob = await removeBackground(target.file);
    const resultSrc = URL.createObjectURL(resultBlob);
    const resultImage = await loadImageFromSrc(resultSrc);

    target.file = resultBlob;
    target.src = resultSrc;
    target.imageElement = resultImage;

    statusPill.textContent = "Pozadie odstránené";
    drawCanvas();
    renderLayerLibrary();
  } catch (error) {
    console.error(error);
    statusPill.textContent = "AI chyba";
    alert("Pozadie sa nepodarilo odstrániť. Skús menší alebo jednoduchší obrázok.");
  } finally {
    removeMainBgBtn.disabled = false;
    removeSelectedBgBtn.disabled = false;
  }
}

function renderLayerLibrary() {
  layerLibrary.innerHTML = "";

  if (layerSources.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-gallery";
    empty.textContent = "Zatiaľ nemáš nahraté žiadne vrstvy.";
    layerLibrary.appendChild(empty);
    return;
  }

  layerSources.forEach((source, index) => {
    const card = document.createElement("div");
    card.className = "layer-card";

    const img = document.createElement("img");
    img.src = source.src;

    const name = document.createElement("p");
    name.textContent = source.name;

    const button = document.createElement("button");
    button.textContent = "Prilepiť";
    button.addEventListener("click", () => addImageLayer(index));

    card.appendChild(img);
    card.appendChild(name);
    card.appendChild(button);

    layerLibrary.appendChild(card);
  });
}

function addImageLayer(index) {
  if (!hasProjectBase()) {
    alert("Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.");
    return;
  }

  saveHistory();

  const source = layerSources[index];
  const ratio = source.imageElement.width / source.imageElement.height;

  let width = 280;
  let height = width / ratio;

  if (height > 280) {
    height = 280;
    width = height * ratio;
  }

  const layer = {
    id: createId(),
    type: "image",
    name: source.name,
    file: source.file,
    src: source.src,
    imageElement: source.imageElement,
    x: canvas.width / 2,
    y: canvas.height / 2,
    width,
    height,
    rotation: 0
  };

  layers.push(layer);
  selectedLayer = layer;
  updateSelectedInfo();
  statusPill.textContent = "Vrstva prilepená";
  drawCanvas();
}

function cloneLayerForDuplicate(layer) {
  if (!layer) return null;

  const copy = {
    ...layer,
    id: createId(),
    x: layer.x + 35,
    y: layer.y + 35
  };

  if (copy.name) {
    copy.name = `${copy.name} copy`;
  }

  return copy;
}

function duplicateSelectedLayer() {
  if (!selectedLayer) {
    alert("Najprv vyber vrstvu, ktorú chceš duplikovať.");
    return;
  }

  saveHistory();

  const copy = cloneLayerForDuplicate(selectedLayer);
  layers.push(copy);
  selectedLayer = copy;

  updateSelectedInfo();
  statusPill.textContent = "Vrstva duplikovaná";
  drawCanvas();
}

function copySelectedLayer() {
  if (!selectedLayer) {
    statusPill.textContent = "Nie je vybraná vrstva";
    return;
  }

  layerClipboard = { ...selectedLayer };
  statusPill.textContent = "Vrstva skopírovaná";
}

function pasteLayer() {
  if (!layerClipboard) {
    statusPill.textContent = "Schránka je prázdna";
    return;
  }

  if (!hasProjectBase()) {
    alert("Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.");
    return;
  }

  saveHistory();

  const pastedLayer = cloneLayerForDuplicate(layerClipboard);
  layers.push(pastedLayer);
  selectedLayer = pastedLayer;

  updateSelectedInfo();
  statusPill.textContent = "Vrstva vložená";
  drawCanvas();
}

function cutSelectedLayer() {
  if (!selectedLayer) {
    statusPill.textContent = "Nie je vybraná vrstva";
    return;
  }

  saveHistory();

  layerClipboard = { ...selectedLayer };
  layers = layers.filter(layer => layer.id !== selectedLayer.id);
  selectedLayer = null;

  updateSelectedInfo();
  statusPill.textContent = "Vrstva vystrihnutá";
  drawCanvas();
}

function addMemeText(topText, bottomText) {
  saveHistory();

  const topLayer = {
    id: createId(),
    type: "meme",
    content: topText.toUpperCase(),
    size: 56,
    x: canvas.width / 2,
    y: 75,
    rotation: 0
  };

  const bottomLayer = {
    id: createId(),
    type: "meme",
    content: bottomText.toUpperCase(),
    size: 56,
    x: canvas.width / 2,
    y: canvas.height - 75,
    rotation: 0
  };

  layers.push(topLayer, bottomLayer);
  selectedLayer = bottomLayer;

  updateSelectedInfo();
  statusPill.textContent = "Meme vygenerované";
  drawCanvas();
}

function generateSmartMeme() {
  if (!hasProjectBase()) {
    alert("Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.");
    return;
  }

  const memeTemplates = {
    school: [
      ["KEĎ SI POVIEŠ", "ŽE TO BUDE LEN MALÁ ÚPRAVA"],
      ["JA O 23:59", "KEĎ ZADANIE JE DO POLNOCI"],
      ["KEĎ UČITEĽ POVEDAL", "ŽE TO BUDE JEDNODUCHÉ"]
    ],
    programmer: [
      ["KEĎ KÓD FUNGUJE", "A TY NEVIEŠ PREČO"],
      ["JA DEBUGGUJEM", "ALE BUG DEBUGGUJE MŇA"],
      ["KEĎ TO FUNGUJE NA PRVÝKRÁT", "A TY TOMU NEVERÍŠ"]
    ],
    pov: [
      ["POV", "PRÁVE SI OBJAVIL ĎALŠÍ WOW EFEKT"],
      ["POV", "KEĎ SA Z OBRÁZKA STANE PROJEKT"],
      ["POV", "KEĎ EDITOR VYZERÁ AKO CANVA"]
    ],
    beforeAfter: [
      ["PRED ÚPRAVOU", "PO ÚPRAVE"],
      ["PRED DEADLINOM", "PO DEADLINE"],
      ["PRED ATELIEROM", "PO ATELIERI"]
    ],
    wow: [
      ["NIKTO:", "JA PRIDÁVAM ĎALŠÍ WOW EFEKT"],
      ["ZADANIE:", "CHCEM NIEČO JEDNODUCHÉ"],
      ["ATELIER CREATOR", "TERAZ UŽ TO VYZERÁ PROFI"]
    ],
    random: [
      ["KEĎ SI POVIEŠ", "ŽE TO BUDE LEN MALÁ ÚPRAVA"],
      ["POV", "KEĎ KÓD FUNGUJE NA PRVÝKRÁT"],
      ["NIKTO:", "JA PRIDÁVAM ĎALŠÍ WOW EFEKT"],
      ["PRED ÚPRAVOU", "PO ÚPRAVE"],
      ["KEĎ TO FUNGUJE", "ALE NEVIEŠ PREČO"]
    ]
  };

  const selectedStyle = memeStyle.value;
  const templates = memeTemplates[selectedStyle] || memeTemplates.random;
  const chosen = templates[Math.floor(Math.random() * templates.length)];

  addMemeText(chosen[0], chosen[1]);
}

function createSafeFileName(name) {
  const cleanedName = name
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9-_]/g, "");

  return cleanedName || "atelier-creator";
}

function applyPreset(presetKey, presetLabel) {
  const presets = {
    normal: [100, 100, 100, 0],
    cinematic: [92, 145, 125, 0],
    vintage: [110, 95, 75, 18],
    dream: [125, 90, 115, 0],
    neon: [115, 155, 185, 0],
    dramatic: [85, 175, 95, 10],
    retro: [108, 88, 72, 22],
    cyberpunk: [95, 170, 190, 8],
    softGlow: [120, 85, 110, 0],
    blackWhite: [105, 135, 0, 100],
    warmSunset: [118, 112, 145, 0],
    coolBlue: [96, 118, 88, 12],
    vivid: [112, 128, 175, 0],
    darkMood: [72, 145, 85, 20],
    popArt: [125, 165, 200, 0],
    fade: [112, 78, 72, 18]
  };

  const selected = presets[presetKey];
  if (!selected) return;

  saveHistory();

  brightness.value = selected[0];
  contrast.value = selected[1];
  saturation.value = selected[2];
  grayscale.value = selected[3];

  filters.brightness = selected[0];
  filters.contrast = selected[1];
  filters.saturation = selected[2];
  filters.grayscale = selected[3];

  statusPill.textContent = `Efekt: ${presetLabel}`;
  updateLabels();
  drawCanvas();
}

mainImageUpload.addEventListener("change", async () => {
  const file = mainImageUpload.files[0];
  if (!file) return;

  saveHistory();

  const src = URL.createObjectURL(file);
  const imageElement = await loadImageFromSrc(src);

  mainImage = {
    id: createId(),
    file,
    src,
    imageElement,
    name: file.name
  };

  selectedLayer = null;
  statusPill.textContent = "Hlavný obrázok načítaný";
  statusText.textContent = `Hlavný obrázok: ${file.name}`;
  updateSelectedInfo();
  drawCanvas();
});

layerImageUpload.addEventListener("change", async () => {
  const files = Array.from(layerImageUpload.files).filter(file => file.type.startsWith("image/"));

  for (const file of files) {
    const src = URL.createObjectURL(file);
    const imageElement = await loadImageFromSrc(src);

    layerSources.push({
      id: createId(),
      file,
      src,
      imageElement,
      name: file.name
    });
  }

  layerImageUpload.value = "";
  renderLayerLibrary();
  statusPill.textContent = "Vrstvy načítané";
});

[brightness, contrast, saturation, grayscale].forEach(input => {
  input.addEventListener("input", () => {
    filters[input.id] = Number(input.value);
    updateLabels();
    drawCanvas();
  });

  input.addEventListener("change", () => {
    saveHistory();
  });
});

document.querySelectorAll(".preset-btn").forEach(button => {
  button.addEventListener("click", () => {
    applyPreset(button.dataset.preset, button.textContent);
  });
});

textSize.addEventListener("input", updateLabels);

addTextBtn.addEventListener("click", () => {
  if (!hasProjectBase()) {
    alert("Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.");
    return;
  }

  const text = textInput.value.trim();

  if (!text) {
    alert("Napíš text.");
    return;
  }

  saveHistory();

  const layer = {
    id: createId(),
    type: "text",
    content: text,
    color: textColor.value,
    size: Number(textSize.value),
    x: canvas.width / 2,
    y: canvas.height / 2,
    rotation: 0
  };

  layers.push(layer);
  selectedLayer = layer;
  textInput.value = "";
  updateSelectedInfo();
  statusPill.textContent = "Text pridaný";
  drawCanvas();
});

addEmojiBtn.addEventListener("click", () => {
  if (!hasProjectBase()) {
    alert("Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.");
    return;
  }

  saveHistory();

  const layer = {
    id: createId(),
    type: "emoji",
    content: emojiSelect.value,
    color: "#ffffff",
    size: 80,
    x: canvas.width / 2,
    y: canvas.height / 2,
    rotation: 0
  };

  layers.push(layer);
  selectedLayer = layer;
  updateSelectedInfo();
  statusPill.textContent = "Emoji pridané";
  drawCanvas();
});

canvas.addEventListener("mousedown", event => {
  const mouse = getMousePosition(event);

  if (selectedLayer && hitTestRotateHandle(mouse, selectedLayer)) {
    saveHistory();
    mode = "rotate";
    startRotation = selectedLayer.rotation || 0;
    startAngle = Math.atan2(mouse.y - selectedLayer.y, mouse.x - selectedLayer.x);
  } else if (selectedLayer && hitTestResizeHandle(mouse, selectedLayer)) {
    saveHistory();
    mode = "resize";
    startWidth = selectedLayer.width || getLayerBounds(selectedLayer).width;
    startHeight = selectedLayer.height || getLayerBounds(selectedLayer).height;
  } else {
    selectTopLayer(mouse);

    if (selectedLayer) {
      saveHistory();
      mode = "move";
      dragOffset.x = mouse.x - selectedLayer.x;
      dragOffset.y = mouse.y - selectedLayer.y;
    } else {
      mode = null;
    }
  }

  canvas.classList.add("dragging");
  drawCanvas();
});

canvas.addEventListener("mousemove", event => {
  if (!mode || !selectedLayer) return;

  const mouse = getMousePosition(event);

  if (mode === "move") {
    selectedLayer.x = mouse.x - dragOffset.x;
    selectedLayer.y = mouse.y - dragOffset.y;
  }

  if (mode === "rotate") {
    const angle = Math.atan2(mouse.y - selectedLayer.y, mouse.x - selectedLayer.x);
    selectedLayer.rotation = startRotation + angle - startAngle;
  }

  if (mode === "resize") {
    const local = rotatePointToLayer(mouse, selectedLayer);
    const newWidth = Math.max(40, Math.abs(local.x) * 2);
    const ratio = startHeight / startWidth;

    if (selectedLayer.type === "image") {
      selectedLayer.width = newWidth;
      selectedLayer.height = newWidth * ratio;
    } else {
      selectedLayer.size = Math.max(20, newWidth / 3);
    }
  }

  drawCanvas();
});

canvas.addEventListener("mouseup", () => {
  mode = null;
  canvas.classList.remove("dragging");
});

canvas.addEventListener("mouseleave", () => {
  mode = null;
  canvas.classList.remove("dragging");
});

generateMemeBtn.addEventListener("click", generateSmartMeme);
duplicateLayerBtn.addEventListener("click", duplicateSelectedLayer);
undoBtn.addEventListener("click", undoLastAction);

deleteLayerBtn.addEventListener("click", () => {
  if (!selectedLayer) {
    alert("Najprv vyber vrstvu.");
    return;
  }

  saveHistory();

  layers = layers.filter(layer => layer.id !== selectedLayer.id);
  selectedLayer = null;
  updateSelectedInfo();
  statusPill.textContent = "Vrstva vymazaná";
  drawCanvas();
});

bringForwardBtn.addEventListener("click", () => {
  if (!selectedLayer) return;

  const index = layers.findIndex(layer => layer.id === selectedLayer.id);
  if (index < 0 || index >= layers.length - 1) return;

  saveHistory();

  [layers[index], layers[index + 1]] = [layers[index + 1], layers[index]];
  statusPill.textContent = "Vrstva presunutá dopredu";
  drawCanvas();
});

sendBackwardBtn.addEventListener("click", () => {
  if (!selectedLayer) return;

  const index = layers.findIndex(layer => layer.id === selectedLayer.id);
  if (index <= 0) return;

  saveHistory();

  [layers[index], layers[index - 1]] = [layers[index - 1], layers[index]];
  statusPill.textContent = "Vrstva presunutá dozadu";
  drawCanvas();
});

removeMainBgBtn.addEventListener("click", () => {
  if (!mainImage) {
    alert("Najprv nahraj hlavný obrázok.");
    return;
  }

  removeBackgroundFromTarget(mainImage);
});

removeSelectedBgBtn.addEventListener("click", () => {
  if (!selectedLayer || selectedLayer.type !== "image") {
    alert("Vyber obrázkovú vrstvu.");
    return;
  }

  removeBackgroundFromTarget(selectedLayer);
});

applyBackgroundBtn.addEventListener("click", () => {
  saveHistory();
  canvasBackground = backgroundColor.value;

  statusPill.textContent = "Farebné pozadie použité";
  statusText.textContent = "Základ projektu: farebné pozadie";

  drawCanvas();
});

transparentBackgroundBtn.addEventListener("click", () => {
  saveHistory();
  canvasBackground = null;

  if (!mainImage) {
    statusPill.textContent = "Čakám na projekt";
    statusText.textContent = "Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.";
  } else {
    statusPill.textContent = "Pozadie je transparentné";
  }

  drawCanvas();
});

function exportCanvas() {
  if (!hasProjectBase()) {
    alert("Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.");
    return;
  }

  const oldSelection = selectedLayer;
  selectedLayer = null;
  drawCanvas();

  const userFileName = createSafeFileName(fileNameInput.value);

  const link = document.createElement("a");
  link.download = `${userFileName}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();

  selectedLayer = oldSelection;
  drawCanvas();

  statusPill.textContent = `Uložené ako ${userFileName}.png`;
}

downloadBtn.addEventListener("click", exportCanvas);

if (downloadBtnPanel) {
  downloadBtnPanel.addEventListener("click", exportCanvas);
}

resetBtn.addEventListener("click", () => {
  saveHistory();

  mainImage = null;
  layers = [];
  selectedLayer = null;
  canvasBackground = null;

  filters.brightness = 100;
  filters.contrast = 100;
  filters.saturation = 100;
  filters.grayscale = 0;

  brightness.value = 100;
  contrast.value = 100;
  saturation.value = 100;
  grayscale.value = 0;

  statusPill.textContent = "Čakám na projekt";
  statusText.textContent = "Najprv nahraj hlavný obrázok alebo nastav farebné pozadie.";

  updateLabels();
  updateSelectedInfo();
  drawCanvas();
});

const backButton = document.getElementById("backButton");

backButton.addEventListener("click", event => {
  event.preventDefault();

  if (window.history.length > 1) {
    window.history.back();
  } else {
    window.location.href = "../index.html";
  }
});

document.addEventListener("keydown", event => {
  const activeElement = document.activeElement;
  const isTyping =
    activeElement &&
    (
      activeElement.tagName === "INPUT" ||
      activeElement.tagName === "TEXTAREA" ||
      activeElement.tagName === "SELECT"
    );

  if (!isTyping && event.ctrlKey) {
    const key = event.key.toLowerCase();

    if (key === "c") {
      event.preventDefault();
      copySelectedLayer();
    }

    if (key === "v") {
      event.preventDefault();
      pasteLayer();
    }

    if (key === "x") {
      event.preventDefault();
      cutSelectedLayer();
    }

    if (key === "z") {
      event.preventDefault();
      undoLastAction();
    }
  }

  if (!isTyping && event.key === "Delete") {
    if (selectedLayer) {
      event.preventDefault();
      saveHistory();
      layers = layers.filter(layer => layer.id !== selectedLayer.id);
      selectedLayer = null;
      updateSelectedInfo();
      statusPill.textContent = "Vrstva vymazaná";
      drawCanvas();
    }
  }
});

const dockButtons = document.querySelectorAll(".dock-btn");
const panelViews = document.querySelectorAll(".panel-view");

dockButtons.forEach(button => {
  button.addEventListener("click", () => {
    const targetPanel = button.dataset.panel;

    dockButtons.forEach(btn => btn.classList.remove("active"));
    panelViews.forEach(panel => panel.classList.remove("active"));

    button.classList.add("active");

    const panel = document.getElementById(targetPanel);
    if (panel) {
      panel.classList.add("active");
    }
  });
});

updateLabels();
updateSelectedInfo();
renderLayerLibrary();
drawPlaceholder();