function getMapStops(experience) {
  return [...(experience.stops || [])].sort(
    (a, b) => Number(a.order) - Number(b.order)
  );
}

/**
 * Creates the static Display 6 route map controller.
 * @param {{ onBack: () => void }} handlers
 */
export function createExperienceMapController({ onBack }) {
  const screenEl = document.getElementById("experience-map-screen");
  const imageEl = document.getElementById("experience-map-image");
  const backBtn = document.getElementById("experience-map-back");
  const titleEl = document.getElementById("experience-map-title");
  const progressEl = document.getElementById("experience-map-progress");
  const stopTitleEl = document.getElementById("experience-map-stop-title");
  const stopSummaryEl = document.getElementById("experience-map-stop-summary");
  const previousTitleEl = document.getElementById(
    "experience-map-previous-title"
  );
  const nextTitleEl = document.getElementById("experience-map-next-title");

  function open(experience) {
    if (!experience?.mapImage) return false;

    const stops = getMapStops(experience);
    const requestedIndex = stops.findIndex(
      (stop) => stop.id === experience.currentStopId
    );
    const currentIndex = requestedIndex >= 0 ? requestedIndex : 0;
    const currentStop = stops[currentIndex];
    const previousStop = stops[currentIndex - 1];
    const nextStop = stops[currentIndex + 1];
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
    previousTitleEl.textContent = previousStop?.title || "Inicio del recorrido";
    nextTitleEl.textContent = nextStop?.title || "Fin del recorrido";

    screenEl.classList.add("is-open");
    screenEl.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => backBtn.focus({ preventScroll: true }));
    return true;
  }

  function close() {
    screenEl.classList.remove("is-open");
    screenEl.setAttribute("aria-hidden", "true");
  }

  backBtn.addEventListener("click", () => {
    onBack?.();
  });

  screenEl.addEventListener("keydown", (event) => {
    if (event.key === "Escape") onBack?.();
  });

  return {
    open,
    close,
  };
}
