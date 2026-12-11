import { saveLastAccessedExperience } from "./last-accessed.js";

const PLACEHOLDER_DURATION_SEC = 105;

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function bindImageWithFallback(imgEl, containerEl) {
  imgEl.addEventListener("error", () => {
    containerEl.classList.add("is-offline");
  });

  imgEl.addEventListener("load", () => {
    containerEl.classList.remove("is-offline");
  });
}

function setImageSource(imgEl, containerEl, src, alt) {
  if (src) {
    containerEl.classList.remove("is-offline");
    imgEl.alt = alt;
    imgEl.src = src;
  } else {
    imgEl.removeAttribute("src");
    imgEl.alt = "";
    containerEl.classList.add("is-offline");
  }
}

/**
 * Creates the Display 2 UI controller for the slide-up info bottom sheet,
 * bottom Spotify-style audio reproduction bar, upper back button, and toast notifications.
 * @param {{
 *   onBackToScan: () => void,
 *   onMinimizeSheet?: () => void,
 *   onExpandSheet?: () => void,
 *   onArSessionStarted?: () => void
 * }} handlers
 */
export function createUiController({
  onBackToScan,
  onMinimizeSheet,
  onExpandSheet,
  onArSessionStarted,
}) {
  const appEl = document.getElementById("app");
  const backToScanBtn = document.getElementById("back-to-scan-btn");
  const sheetEl = document.getElementById("info-sheet");
  const sheetMinimizeBtn = document.getElementById("sheet-minimize-btn");
  const sheetBodyEl = document.getElementById("sheet-body");
  const categoryEl = document.getElementById("sheet-category");
  const titleEl = document.getElementById("sheet-title");
  const mediaEl = document.getElementById("sheet-media");
  const imageEl = document.getElementById("sheet-image");
  const captionEl = document.getElementById("sheet-caption");
  const descriptionEl = document.getElementById("sheet-description");

  const audioPlayerEl = document.getElementById("audio-player");
  const audioThumbWrap = document.getElementById("audio-thumb-wrap");
  const audioThumbImg = document.getElementById("audio-thumb-img");
  const audioToggleBtn = document.getElementById("audio-toggle-btn");
  const audioTitleEl = document.getElementById("audio-title");
  const audioTimeEl = document.getElementById("audio-time");
  const audioProgressTrack = document.getElementById("audio-progress-track");
  const audioProgressFill = document.getElementById("audio-progress-fill");
  const audioExpandBtn = document.getElementById("audio-expand-btn");

  const toastEl = document.getElementById("qr-toast");
  const toastMessageEl = document.getElementById("toast-message");
  const toastDismissBtn = document.getElementById("toast-dismiss-btn");

  let toastTimer = null;
  let activeToastDismissCallback = null;
  let arModelViewer = null;

  function getArModelViewer() {
    if (arModelViewer) return arModelViewer;

    const viewer = document.createElement("model-viewer");
    viewer.className = "sheet-model-viewer";
    viewer.setAttribute("camera-controls", "");
    viewer.setAttribute("auto-rotate", "");
    viewer.setAttribute("shadow-intensity", "1");
    viewer.setAttribute("ar", "");
    viewer.setAttribute("ar-modes", "webxr scene-viewer quick-look");
    viewer.setAttribute("environment-image", "neutral");

    const arButton = document.createElement("button");
    arButton.type = "button";
    arButton.slot = "ar-button";
    arButton.className = "sheet-ar-button";
    arButton.textContent = "Ver en tu espacio (AR)";
    arButton.setAttribute(
      "aria-label",
      "Ver este modelo en tu espacio con realidad aumentada"
    );

    // model-viewer activates AR from its AR-button slot container. This
    // listener only releases the QR camera before the handoff begins.
    arButton.addEventListener("click", () => {
      onArSessionStarted?.();
    });

    viewer.appendChild(arButton);
    viewer.addEventListener("ar-status", (event) => {
      if (event.detail?.status === "session-started") {
        onArSessionStarted?.();
      }
    });

    arModelViewer = viewer;
    return viewer;
  }

  function renderSheetMedia(item) {
    if (item.arModel) {
      const viewer = getArModelViewer();
      viewer.setAttribute("src", item.arModel);
      viewer.setAttribute("poster", item.image || "");
      viewer.setAttribute("alt", item.title || "");
      viewer.removeAttribute("paused");
      mediaEl.classList.remove("is-offline");
      mediaEl.classList.add("has-model");

      if (viewer.parentElement !== mediaEl) {
        mediaEl.appendChild(viewer);
      }
      return;
    }

    mediaEl.classList.remove("has-model");
    if (arModelViewer?.parentElement === mediaEl) {
      mediaEl.removeChild(arModelViewer);
    }
    setImageSource(
      imageEl,
      mediaEl,
      item.image,
      item.imageCaption || item.title || ""
    );
  }

  // Placeholder audio playback state (ready to swap for real <audio> src later)
  let audioDuration = PLACEHOLDER_DURATION_SEC;
  let audioElapsed = 0;
  let isPlaying = false;
  let playbackTimer = null;
  let lastTickMs = 0;

  bindImageWithFallback(imageEl, mediaEl);
  bindImageWithFallback(audioThumbImg, audioThumbWrap);

  function renderAudioState() {
    const clamped = Math.min(audioDuration, Math.max(0, audioElapsed));
    const pct = audioDuration > 0 ? (clamped / audioDuration) * 100 : 0;

    audioPlayerEl.dataset.playing = String(isPlaying);
    audioToggleBtn.setAttribute(
      "aria-label",
      isPlaying ? "Pause audio track" : "Play audio track"
    );
    audioTimeEl.textContent = `${formatTime(clamped)} / ${formatTime(audioDuration)}`;
    audioProgressFill.style.width = `${pct.toFixed(1)}%`;
    audioProgressTrack.setAttribute("aria-valuemax", String(audioDuration));
    audioProgressTrack.setAttribute("aria-valuenow", String(Math.floor(clamped)));
  }

  function stopPlaybackTimer() {
    if (playbackTimer !== null) {
      clearInterval(playbackTimer);
      playbackTimer = null;
    }
  }

  function pauseAudio() {
    isPlaying = false;
    stopPlaybackTimer();
    renderAudioState();
  }

  function playAudio() {
    if (audioElapsed >= audioDuration) {
      audioElapsed = 0;
    }
    isPlaying = true;
    lastTickMs = Date.now();
    stopPlaybackTimer();
    playbackTimer = setInterval(() => {
      const now = Date.now();
      audioElapsed += (now - lastTickMs) / 1000;
      lastTickMs = now;
      if (audioElapsed >= audioDuration) {
        audioElapsed = audioDuration;
        pauseAudio();
        return;
      }
      renderAudioState();
    }, 250);
    renderAudioState();
  }

  function resetAudio() {
    pauseAudio();
    audioElapsed = 0;
    appEl.dataset.audioActive = "false";
    audioPlayerEl.dataset.sheetOpen = "false";
    renderAudioState();
  }

  audioToggleBtn.addEventListener("click", () => {
    if (isPlaying) pauseAudio();
    else playAudio();
  });

  audioProgressTrack.addEventListener("click", (event) => {
    const rect = audioProgressTrack.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audioElapsed = ratio * audioDuration;
    lastTickMs = Date.now();
    renderAudioState();
  });

  audioProgressTrack.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      audioElapsed = Math.min(audioDuration, audioElapsed + 5);
      renderAudioState();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      audioElapsed = Math.max(0, audioElapsed - 5);
      renderAudioState();
    }
  });

  audioExpandBtn.addEventListener("click", () => {
    onExpandSheet?.();
  });

  backToScanBtn.addEventListener("click", () => {
    resetAudio();
    closeInfoSheet();
    onBackToScan?.();
  });

  function minimizeSheet() {
    closeInfoSheet();
    audioPlayerEl.dataset.sheetOpen = "false";
    onMinimizeSheet?.();
  }

  // Slide-down drag & tap gesture to minimize sheet while keeping bottom audio active
  let dragStartY = 0;
  let dragCurrentY = 0;
  let isDraggingSheet = false;
  let didDragMove = false;

  function startSheetDrag(clientY, fromHandle) {
    if (!sheetEl.classList.contains("is-open")) return;
    if (!fromHandle && sheetBodyEl.scrollTop > 0) return;
    dragStartY = clientY;
    dragCurrentY = clientY;
    isDraggingSheet = true;
    didDragMove = false;
  }

  function moveSheetDrag(clientY) {
    if (!isDraggingSheet) return;
    const deltaY = clientY - dragStartY;
    if (deltaY <= 0) {
      if (didDragMove) {
        sheetEl.style.transform = "translateY(0px)";
      }
      return;
    }

    if (deltaY > 6) {
      didDragMove = true;
      sheetEl.classList.add("is-dragging");
    }
    dragCurrentY = clientY;
    sheetEl.style.transform = `translateY(${deltaY}px)`;
  }

  function endSheetDrag() {
    if (!isDraggingSheet) return;
    const deltaY = dragCurrentY - dragStartY;
    isDraggingSheet = false;
    sheetEl.classList.remove("is-dragging");
    sheetEl.style.transform = "";

    if (didDragMove && deltaY > 72) {
      minimizeSheet();
    }
  }

  sheetMinimizeBtn.addEventListener("click", () => {
    if (didDragMove) {
      didDragMove = false;
      return;
    }
    minimizeSheet();
  });

  sheetMinimizeBtn.addEventListener("pointerdown", (e) => {
    startSheetDrag(e.clientY, true);
  });

  sheetEl.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      if (sheetMinimizeBtn.contains(e.target)) return;
      startSheetDrag(e.touches[0].clientY, false);
    },
    { passive: true }
  );

  window.addEventListener(
    "pointermove",
    (e) => {
      moveSheetDrag(e.clientY);
    },
    { passive: true }
  );

  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1) return;
      moveSheetDrag(e.touches[0].clientY);
    },
    { passive: true }
  );

  window.addEventListener("pointerup", endSheetDrag);
  window.addEventListener("pointercancel", endSheetDrag);
  window.addEventListener("touchend", endSheetDrag);
  window.addEventListener("touchcancel", endSheetDrag);

  function hideToast({ triggerCallback = false } = {}) {
    if (toastTimer !== null) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }

    toastEl.classList.remove("is-visible");
    toastEl.setAttribute("aria-hidden", "true");

    const callback = activeToastDismissCallback;
    activeToastDismissCallback = null;
    if (triggerCallback && callback) {
      callback();
    }
  }

  toastDismissBtn.addEventListener("click", () => {
    hideToast({ triggerCallback: true });
  });

  function openInfoSheet(item, { preserveAudio = false } = {}) {
    hideToast({ triggerCallback: false });

    if (item.key) {
      saveLastAccessedExperience(item.key, item);
    }

    categoryEl.textContent = item.category || "";
    titleEl.textContent = item.title || "";
    captionEl.textContent = item.imageCaption || "";
    descriptionEl.textContent = item.description || "";
    audioTitleEl.textContent =
      item.audioTitle || `${item.title || "Audio Guide"} — Guía Sonora`;

    if (!preserveAudio) {
      audioDuration = item.audioDuration || PLACEHOLDER_DURATION_SEC;
      audioElapsed = 0;
      pauseAudio();
    }

    renderSheetMedia(item);
    setImageSource(audioThumbImg, audioThumbWrap, item.image, "");

    appEl.dataset.audioActive = "true";
    audioPlayerEl.dataset.sheetOpen = "true";
    sheetBodyEl.scrollTop = 0;
    sheetEl.classList.add("is-open");
    sheetEl.setAttribute("aria-hidden", "false");
  }

  function closeInfoSheet() {
    sheetEl.classList.remove("is-open", "is-dragging");
    sheetEl.style.transform = "";
    sheetEl.setAttribute("aria-hidden", "true");
    audioPlayerEl.dataset.sheetOpen = "false";
    arModelViewer?.setAttribute("paused", "");
  }

  function showNotice(message, { durationMs = 2500, onDismiss = null } = {}) {
    hideToast({ triggerCallback: false });

    toastMessageEl.textContent = message;
    activeToastDismissCallback = onDismiss;

    toastEl.classList.add("is-visible");
    toastEl.setAttribute("aria-hidden", "false");

    toastTimer = setTimeout(() => {
      hideToast({ triggerCallback: true });
    }, durationMs);
  }

  function showToast(rawText, onDismiss, durationMs = 2500) {
    showNotice(`Unrecognized QR: "${rawText}"`, {
      durationMs,
      onDismiss,
    });
  }

  renderAudioState();

  return {
    openInfoSheet,
    closeInfoSheet,
    resetAudio,
    showNotice,
    showToast,
    hideToast,
  };
}
