
const $ = id => document.getElementById(id);

const fileInput = $("fileInput");
const dropzone = $("dropzone");
const editor = $("editor");
const fileList = $("fileList");
const results = $("results");
const resultList = $("resultList");
const format = $("format");
const quality = $("quality");
const resizeMode = $("resizeMode");
const widthInput = $("width");
const heightInput = $("height");
const lockRatio = $("lockRatio");
const dimensions = $("dimensions");
const status = $("status");
const convertBtn = $("convertBtn");

let files = [];
let outputs = [];
let rotation = 0;
let flipX = 1;
let flipY = 1;
let originalRatio = 1;
let toastTimer;

// ---------- UTILITIES ----------

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(2) + " MB";
}

function safeName(name) {
  return name.replace(/\.[^/.]+$/, "")
    .replace(/[^a-z0-9_-]/gi, "_")
    .slice(0, 80) || "image";
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

function updateInterface() {
  editor.classList.toggle("visible", files.length > 0);
  $("fileCount").textContent = files.length;

  if (!files.length) {
    status.textContent = "Ready to convert";
  }
}

function clearOutputs() {
  outputs.forEach(item => {
    if (item.url) URL.revokeObjectURL(item.url);
  });

  outputs = [];
  results.hidden = true;
  resultList.innerHTML = "";
}

// ---------- FILE UPLOAD ----------

function addFiles(selected) {
  const incoming = Array.from(selected);
  let added = 0;

  for (const file of incoming) {
    if (!file.type.startsWith("image/")) {
      showToast("Skipped a file that is not an image.");
      continue;
    }

    if (file.size > 40 * 1024 * 1024) {
      showToast("Skipped " + file.name + ": file exceeds 40 MB.");
      continue;
    }

    if (files.some(item => item.file === file)) continue;

    if (files.length >= 20) {
      showToast("Maximum 20 images per session.");
      break;
    }

    const url = URL.createObjectURL(file);

    const item = {
      file,
      url,
      width: 0,
      height: 0
    };

    files.push(item);

    // Automatically detect dimensions of the first image.
    if (files.length === 1) {
      loadImage(url)
        .then(image => {
          if (files[0] !== item) return;

          originalRatio =
            image.naturalWidth / image.naturalHeight;

          widthInput.value = image.naturalWidth;
          heightInput.value = image.naturalHeight;
        })
        .catch(error => {
          console.error("Image dimension error:", error);
        });
    }

    added++;
  }

  clearOutputs();
  renderFiles();
  updateInterface();

  if (added) {
    showToast(added + " image(s) added.");
  }
}

function renderFiles() {
  fileList.innerHTML = "";

  files.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "file-item";

    const thumb = document.createElement("img");
    thumb.className = "file-thumb";
    thumb.src = item.url;
    thumb.alt = "Preview of " + item.file.name;

    const info = document.createElement("div");
    info.className = "file-info";

    const name = document.createElement("strong");
    name.textContent = item.file.name;

    const details = document.createElement("small");
    details.textContent = formatBytes(item.file.size);

    info.append(name, details);

    const remove = document.createElement("button");
    remove.className = "remove-btn";
    remove.textContent = "×";
    remove.title = "Remove image";
    remove.setAttribute(
      "aria-label",
      "Remove " + item.file.name
    );

    remove.addEventListener("click", () => {
      URL.revokeObjectURL(item.url);

      files.splice(index, 1);

      clearOutputs();
      renderFiles();
      updateInterface();

      if (files.length) {
        loadImage(files[0].url).then(image => {
          originalRatio =
            image.naturalWidth / image.naturalHeight;

          widthInput.value = image.naturalWidth;
          heightInput.value = image.naturalHeight;
        }).catch(console.error);
      }
    });

    row.append(thumb, info, remove);
    fileList.appendChild(row);
  });
}

fileInput.addEventListener("change", event => {
  addFiles(event.target.files);
  fileInput.value = "";
});

$("addMore").addEventListener("click", () => {
  fileInput.click();
});

dropzone.addEventListener("dragover", event => {
  event.preventDefault();
  dropzone.classList.add("dragging");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("dragging");
});

dropzone.addEventListener("drop", event => {
  event.preventDefault();
  dropzone.classList.remove("dragging");
  addFiles(event.dataTransfer.files);
});

// ---------- SETTINGS ----------

quality.addEventListener("input", () => {
  $("qualityValue").textContent = quality.value + "%";
});

resizeMode.addEventListener("change", () => {
  dimensions.classList.toggle(
    "visible",
    resizeMode.value === "custom"
  );

  if (resizeMode.value === "custom" && files.length) {
    loadImage(files[0].url).then(image => {
      if (!widthInput.value || !heightInput.value) {
        widthInput.value = image.naturalWidth;
        heightInput.value = image.naturalHeight;
      }

      originalRatio =
        image.naturalWidth / image.naturalHeight;
    }).catch(console.error);
  }
});

widthInput.addEventListener("input", () => {
  if (!lockRatio.checked || !originalRatio) return;

  const width = Number(widthInput.value);

  if (width > 0) {
    heightInput.value = Math.max(
      1,
      Math.round(width / originalRatio)
    );
  }
});

heightInput.addEventListener("input", () => {
  if (!lockRatio.checked || !originalRatio) return;

  const height = Number(heightInput.value);

  if (height > 0) {
    widthInput.value = Math.max(
      1,
      Math.round(height * originalRatio)
    );
  }
});

// ---------- TRANSFORMATIONS ----------

function setRotation(value) {
  rotation = ((value % 360) + 360) % 360;
}

$("rotateLeft").addEventListener("click", () => {
  setRotation(rotation - 90);
  showToast("Rotation updated.");
});

$("rotateRight").addEventListener("click", () => {
  setRotation(rotation + 90);
  showToast("Rotation updated.");
});

$("flipH").addEventListener("click", () => {
  flipX *= -1;
  showToast("Horizontal flip updated.");
});

$("flipV").addEventListener("click", () => {
  flipY *= -1;
  showToast("Vertical flip updated.");
});

$("resetTransform").addEventListener("click", () => {
  rotation = 0;
  flipX = 1;
  flipY = 1;
  showToast("Transformations reset.");
});

// ---------- IMAGE LOADING ----------

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      if (!image.naturalWidth || !image.naturalHeight) {
        reject(new Error("Invalid image dimensions."));
        return;
      }

      resolve(image);
    };

    image.onerror = () => {
      reject(new Error("This image could not be decoded."));
    };

    image.src = url;
  });
}

// ---------- CONVERSION ----------

async function convertOne(item, settings) {
  const image = await loadImage(item.url);

  const swapped = settings.rotation % 180 !== 0;

  const sourceWidth = swapped
    ? image.naturalHeight
    : image.naturalWidth;

  const sourceHeight = swapped
    ? image.naturalWidth
    : image.naturalHeight;

  let outputWidth = sourceWidth;
  let outputHeight = sourceHeight;

  if (settings.resize) {
    outputWidth = settings.width;
    outputHeight = settings.height;
  }

  if (
    !Number.isInteger(outputWidth) ||
    !Number.isInteger(outputHeight) ||
    outputWidth < 1 ||
    outputHeight < 1 ||
    outputWidth > 12000 ||
    outputHeight > 12000
  ) {
    throw new Error("Invalid output dimensions.");
  }

  if (outputWidth * outputHeight > 40000000) {
    throw new Error("Output resolution is too large.");
  }

  const canvas = document.createElement("canvas");

  canvas.width = outputWidth;
  canvas.height = outputHeight;

  const ctx = canvas.getContext("2d", {
    alpha: settings.format !== "image/jpeg"
  });

  if (!ctx) {
    throw new Error("Canvas is unavailable.");
  }

  if (settings.format === "image/jpeg") {
    ctx.fillStyle = settings.background;
    ctx.fillRect(0, 0, outputWidth, outputHeight);
  }

  ctx.save();

  ctx.translate(outputWidth / 2, outputHeight / 2);

  ctx.rotate(settings.rotation * Math.PI / 180);

  ctx.scale(settings.flipX, settings.flipY);

  ctx.drawImage(
    image,
    -outputWidth / 2,
    -outputHeight / 2,
    outputWidth,
    outputHeight
  );

  ctx.restore();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      result => {
        if (!result) {
          reject(new Error("Image encoding failed."));
        } else {
          resolve(result);
        }
      },
      settings.format,
      settings.quality
    );
  });

  if (blob.type !== settings.format) {
    throw new Error(
      "Your browser does not support this output format."
    );
  }

  return {
    blob,
    width: outputWidth,
    height: outputHeight
  };
}

// ---------- VALIDATION ----------

function getSettings() {
  const resize = resizeMode.value === "custom";

  const width = Number(widthInput.value);
  const height = Number(heightInput.value);

  if (resize) {
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width > 12000 ||
      height > 12000
    ) {
      throw new Error("Enter valid image dimensions.");
    }

    if (width * height > 40000000) {
      throw new Error(
        "Maximum output resolution is 40 megapixels."
      );
    }
  }

  return {
    format: format.value,
    quality: Number(quality.value) / 100,
    resize,
    width,
    height,
    rotation,
    flipX,
    flipY,
    background: $("background").value
  };
}

// ---------- CONVERT ALL IMAGES ----------

convertBtn.addEventListener("click", async () => {
  if (!files.length) {
    showToast("Upload an image first.");
    return;
  }

  let settings;

  try {
    settings = getSettings();
  } catch (error) {
    showToast(error.message);
    return;
  }

  clearOutputs();

  convertBtn.disabled = true;
  convertBtn.textContent = "Converting...";

  let successful = 0;
  let failed = 0;

  for (let i = 0; i < files.length; i++) {
    const item = files[i];

    status.textContent =
      "Processing " + (i + 1) + " of " + files.length + "...";

    try {
      const converted = await convertOne(item, settings);

      const extension = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp"
      }[settings.format];

      const blob = converted.blob;
      const url = URL.createObjectURL(blob);

      outputs.push({
        url,
        blob,
        name: safeName(item.file.name) + "." + extension,
        originalSize: item.file.size,
        convertedSize: blob.size,
        width: converted.width,
        height: converted.height
      });

      successful++;

    } catch (error) {
      console.error(
        "Conversion error:",
        item.file.name,
        error
      );

      outputs.push({
        name: item.file.name,
        error: error.message
      });

      failed++;
    }
  }

  renderResults();

  results.hidden = false;

  $("resultSummary").textContent =
    successful + " converted successfully · " +
    failed + " failed.";

  status.textContent = "Conversion completed.";

  convertBtn.disabled = false;
  convertBtn.textContent = "Convert images →";

  showToast("Conversion process finished.");
});

// ---------- RESULTS ----------

function renderResults() {
  resultList.innerHTML = "";

  outputs.forEach(output => {
    const row = document.createElement("div");
    row.className = "result-item";

    const info = document.createElement("div");
    info.className = "result-details";

    const name = document.createElement("strong");
    name.textContent = output.name;

    const detail = document.createElement("p");

    if (output.error) {
      detail.textContent = "Failed: " + output.error;
      detail.style.color = "#ff8295";
    } else {
      const difference =
        (1 - output.convertedSize / output.originalSize) * 100;

      const comparison = difference >= 0
        ? difference.toFixed(1) + "% smaller"
        : Math.abs(difference).toFixed(1) + "% larger";

      detail.textContent =
        output.width + " × " + output.height + " px · " +
        formatBytes(output.originalSize) + " → " +
        formatBytes(output.convertedSize) + " · " +
        comparison;
    }

    info.append(name, detail);
    row.appendChild(info);

    if (!output.error) {
      const link = document.createElement("a");

      link.href = output.url;
      link.download = output.name;
      link.className = "download-btn";
      link.textContent = "↓ Download";

      row.appendChild(link);
    }

    resultList.appendChild(row);
  });
}

// ---------- CLEAR WORKSPACE ----------

$("clearBtn").addEventListener("click", () => {
  files.forEach(item => URL.revokeObjectURL(item.url));

  files = [];

  clearOutputs();
  renderFiles();
  updateInterface();

  rotation = 0;
  flipX = 1;
  flipY = 1;
  originalRatio = 1;

  widthInput.value = "";
  heightInput.value = "";

  showToast("Workspace cleared.");
});

$("newSession").addEventListener("click", () => {
  clearOutputs();

  files.forEach(item => URL.revokeObjectURL(item.url));

  files = [];

  rotation = 0;
  flipX = 1;
  flipY = 1;
  originalRatio = 1;

  widthInput.value = "";
  heightInput.value = "";

  renderFiles();
  updateInterface();

  results.hidden = true;

  window.scrollTo({
    top: $("workspace").offsetTop - 20,
    behavior: "smooth"
  });
});

// ---------- INITIALIZE ----------

updateInterface();
