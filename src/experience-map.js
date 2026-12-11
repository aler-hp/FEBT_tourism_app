function getMapStops(experience) {
  return [...(experience.stops || [])].sort(
    (a, b) => Number(a.order) - Number(b.order)
  );
}

/**
 * Creates the static Display 6 route map controller.
 * @param {{
 *   onBack: () => void,
 *   onScanQr: (experience: object, stop: object) => void
 * }} handlers
 */
export function createExperienceMapController({ onBack, onScanQr }) {
  const screenEl = document.getElementById("experience-map-screen");
  const imageEl = document.getElementById("experience-map-image");
  const backBtn = document.getElementById("experience-map-back");
  const titleEl = document.getElementById("experience-map-title");
  const progressEl = document.getElementById("experience-map-progress");
  const stopTitleEl = document.getElementById("experience-map-stop-title");
  const stopSummaryEl = document.getElementById("experience-map-stop-summary");
  const scanBtn = document.getElementById("experience-map-scan");

  let currentExperience = null;
  let currentStop = null;

  function open(experience) {
    if (!experience?.mapImage) return false;

    const stops = getMapStops(experience);
    const requestedIndex = stops.findIndex(
      (stop) => stop.id === experience.currentStopId
    );
    const currentIndex = requestedIndex >= 0 ? requestedIndex : 0;
    currentExperience = experience;
    currentStop = stops[currentIndex] || null;
    const distance = experience.distance ? ` · ${experience.distance}` : "";

    titleEl.textContent = experience.title || "Recorrido";
    imageEl.src = experience.mapImage;
    imageEl.alt = `Mapa del recorrido de ${experience.title || "la experiencia"}: ${stops
      .map((stop) => stop.title)
      .join(", ")}`;
    progressEl.textContent = `Parada actual · ${currentIndex + 1} de ${
      stops.length
    }${distance}`;
    stopTitleEl.textContent = currentStop?.title || "Recorrido";
    stopSummaryEl.textContent = currentStop?.summary || "";
    scanBtn.hidden = !currentStop?.qrKey;
    scanBtn.setAttribute(
      "aria-label",
      currentStop?.qrKey
        ? `Escanear el código QR de ${currentStop.title}`
        : "Escanear código QR"
    );

    screenEl.classList.add("is-open");
    screenEl.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => backBtn.focus({ preventScroll: true }));
    return true;
  }

  function close() {
    screenEl.classList.remove("is-open");
    screenEl.setAttribute("aria-hidden", "true");
    currentExperience = null;
    currentStop = null;
  }

  backBtn.addEventListener("click", () => {
    onBack?.();
  });

  scanBtn.addEventListener("click", () => {
    if (currentExperience && currentStop) {
      onScanQr?.(currentExperience, currentStop);
    }
  });

  screenEl.addEventListener("keydown", (event) => {
    if (event.key === "Escape") onBack?.();
  });

  return {
    open,
    close,
  };
}
