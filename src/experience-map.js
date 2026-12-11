import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER = [-16.3989, -71.5356];
const DEFAULT_ZOOM = 14;
const ACTIVE_ZOOM = 16;

function getMapStops(experience) {
  return [...(experience.stops || [])]
    .filter(
      (stop) =>
        stop.coords &&
        Number.isFinite(Number(stop.coords.lat)) &&
        Number.isFinite(Number(stop.coords.lng))
    )
    .sort((a, b) => Number(a.order) - Number(b.order));
}

function createMarkerIcon(stop, isActive) {
  return L.divIcon({
    className: "experience-map-marker-wrap",
    html: `<span class="experience-map-marker${isActive ? " is-active" : ""}">${stop.order}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

/**
 * Creates the Display 6 route map controller.
 * @param {{ onBack: () => void }} handlers
 */
export function createExperienceMapController({ onBack }) {
  const screenEl = document.getElementById("experience-map-screen");
  const canvasEl = document.getElementById("experience-map-canvas");
  const backBtn = document.getElementById("experience-map-back");
  const titleEl = document.getElementById("experience-map-title");
  const progressEl = document.getElementById("experience-map-progress");
  const stopTitleEl = document.getElementById("experience-map-stop-title");
  const stopSummaryEl = document.getElementById("experience-map-stop-summary");
  const prevBtn = document.getElementById("experience-map-prev");
  const nextBtn = document.getElementById("experience-map-next");

  let map = null;
  let routeLayer = null;
  let markers = [];
  let stops = [];
  let activeIndex = 0;
  let currentExperience = null;

  function ensureMap() {
    if (map) return map;

    map = L.map(canvasEl, {
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
    });
    map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      detectRetina: true,
    }).addTo(map);

    routeLayer = L.layerGroup().addTo(map);
    return map;
  }

  function updateSelectionUi() {
    if (!stops.length) {
      progressEl.textContent = "Recorrido";
      stopTitleEl.textContent = "Sin paradas disponibles";
      stopSummaryEl.textContent = "No hay coordenadas para este recorrido.";
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      return;
    }

    const stop = stops[activeIndex];
    const distance = currentExperience?.distance
      ? ` · ${currentExperience.distance}`
      : "";

    progressEl.textContent = `Parada ${activeIndex + 1} de ${stops.length}${distance}`;
    stopTitleEl.textContent = stop.title || "Parada";
    stopSummaryEl.textContent = stop.summary || "";
    prevBtn.disabled = activeIndex === 0;
    nextBtn.disabled = activeIndex === stops.length - 1;

    for (const [index, marker] of markers.entries()) {
      const markerEl = marker
        .getElement()
        ?.querySelector(".experience-map-marker");
      if (!markerEl) continue;
      markerEl.classList.toggle("is-active", index === activeIndex);
      markerEl.classList.toggle("is-first", index === 0);
    }
  }

  function selectStop(index, { pan = true } = {}) {
    if (!stops.length) return;

    activeIndex = Math.min(stops.length - 1, Math.max(0, index));
    updateSelectionUi();

    if (pan && map) {
      const stop = stops[activeIndex];
      map.flyTo(
        [Number(stop.coords.lat), Number(stop.coords.lng)],
        Math.max(map.getZoom(), ACTIVE_ZOOM),
        { duration: 0.55 }
      );
    }
  }

  function renderRoute(experience) {
    const mapInstance = ensureMap();
    routeLayer.clearLayers();
    markers = [];
    stops = getMapStops(experience);
    activeIndex = 0;

    if (!stops.length) {
      updateSelectionUi();
      mapInstance.invalidateSize();
      return;
    }

    const latLngs = stops.map((stop) => [
      Number(stop.coords.lat),
      Number(stop.coords.lng),
    ]);

    if (latLngs.length > 1) {
      L.polyline(latLngs, {
        color: "#FFF9FB",
        weight: 7,
        opacity: 0.9,
        lineCap: "round",
      }).addTo(routeLayer);

      L.polyline(latLngs, {
        color: "#9E0031",
        weight: 3,
        opacity: 0.9,
        dashArray: "6 8",
        lineCap: "round",
      }).addTo(routeLayer);
    }

    for (const [index, stop] of stops.entries()) {
      const marker = L.marker(
        [Number(stop.coords.lat), Number(stop.coords.lng)],
        {
          icon: createMarkerIcon(stop, index === 0),
          title: stop.title || `Parada ${index + 1}`,
          riseOnHover: true,
          keyboard: true,
        }
      ).addTo(routeLayer);

      marker.on("click", () => selectStop(index));
      markers.push(marker);
    }

    mapInstance.invalidateSize();
    updateSelectionUi();

    if (latLngs.length > 1) {
      mapInstance.fitBounds(L.latLngBounds(latLngs), {
        paddingTopLeft: [40, 116],
        paddingBottomRight: [40, 250],
        maxZoom: 16,
      });
    } else {
      mapInstance.setView(latLngs[0], ACTIVE_ZOOM);
    }
  }

  function open(experience) {
    if (!experience) return;

    currentExperience = experience;
    stops = getMapStops(experience);
    titleEl.textContent = experience.title || "Recorrido";
    screenEl.classList.add("is-open");
    screenEl.setAttribute("aria-hidden", "false");

    requestAnimationFrame(() => {
      renderRoute(experience);
      requestAnimationFrame(() => {
        map?.invalidateSize();
      });
    });
  }

  function close() {
    screenEl.classList.remove("is-open");
    screenEl.setAttribute("aria-hidden", "true");
  }

  backBtn.addEventListener("click", () => {
    onBack?.();
  });

  prevBtn.addEventListener("click", () => {
    selectStop(activeIndex - 1);
  });

  nextBtn.addEventListener("click", () => {
    selectStop(activeIndex + 1);
  });

  screenEl.addEventListener("keydown", (event) => {
    if (event.key === "Escape") onBack?.();
  });

  return {
    open,
    close,
  };
}
