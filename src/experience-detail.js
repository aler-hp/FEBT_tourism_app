const NAME_STOP_WORDS = new Set(["de", "del", "el", "la", "las", "los", "y"]);

function createElement(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

function getInitials(value) {
  const words = String(value || "")
    .trim()
    .split(/\s+/)
    .filter((word) => {
      const normalized = word.toLowerCase().replace(/[^\p{L}]/gu, "");
      return normalized && !NAME_STOP_WORDS.has(normalized);
    });

  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

function formatRating(value) {
  const rating = Number(value);
  return Number.isFinite(rating) ? rating.toFixed(1) : "—";
}

function getPrimaryAction(experience) {
  const action = experience.primaryAction || {};
  return {
    type: action.type || "map",
    label: action.label || "Iniciar recorrido en mapa",
    message: action.message || "",
  };
}

/**
 * Creates the Display 5 controller for the experience overview and itinerary.
 * @param {{
 *   onBack: () => void,
 *   onStartRoute: (experience: object) => void
 * }} handlers
 */
export function createExperienceDetailController({ onBack, onStartRoute }) {
  const screenEl = document.getElementById("experience-detail-screen");
  const scrollEl = document.getElementById("experience-detail-scroll");
  const galleryEl = document.getElementById("experience-detail-gallery");
  const galleryDotsEl = document.getElementById(
    "experience-detail-gallery-dots"
  );
  const backBtn = document.getElementById("experience-detail-back");
  const categoryEl = document.getElementById("experience-detail-category");
  const titleEl = document.getElementById("experience-detail-title");
  const durationEl = document.getElementById("experience-detail-duration");
  const distanceEl = document.getElementById("experience-detail-distance");
  const ratingEl = document.getElementById("experience-detail-rating");
  const reviewsEl = document.getElementById("experience-detail-reviews");
  const descriptionEl = document.getElementById(
    "experience-detail-description"
  );
  const stopsListEl = document.getElementById("experience-stops-list");
  const startRouteBtn = document.getElementById("experience-start-route");
  const redemptionLayerEl = document.getElementById(
    "experience-redemption-layer"
  );
  const redemptionBackdropEl = document.getElementById(
    "experience-redemption-backdrop"
  );
  const redemptionCloseBtn = document.getElementById(
    "experience-redemption-close"
  );
  const redemptionFormEl = document.getElementById(
    "experience-redemption-form"
  );
  const redemptionMessageEl = document.getElementById(
    "experience-redemption-message"
  );
  const redemptionCodeGroupEl = document.querySelector(
    ".experience-redemption-code-group"
  );
  const redemptionCodeInputs = Array.from(
    document.querySelectorAll(".experience-redemption-digit")
  );
  const redemptionSubmitBtn = document.querySelector(
    ".experience-redemption-submit"
  );
  const redemptionStatusEl = document.getElementById(
    "experience-redemption-status"
  );

  let currentExperience = null;
  let galleryDots = [];

  function updateGalleryDots() {
    if (galleryDots.length === 0) return;

    const width = galleryEl.clientWidth;
    if (!width) return;

    const activeIndex = Math.min(
      galleryDots.length - 1,
      Math.max(0, Math.round(galleryEl.scrollLeft / width))
    );

    for (const [index, dot] of galleryDots.entries()) {
      const isActive = index === activeIndex;
      dot.classList.toggle("is-active", isActive);
      if (isActive) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    }
  }

  function renderGallery(experience) {
    const images =
      Array.isArray(experience.images) && experience.images.length > 0
        ? experience.images
        : experience.image
          ? [experience.image]
          : [];
    const slides = images.length > 0 ? images : [null];
    const initials = getInitials(experience.title);

    galleryEl.replaceChildren();
    galleryDotsEl.replaceChildren();
    galleryDots = [];
    galleryEl.setAttribute(
      "aria-label",
      `Imágenes de ${experience.title || "la experiencia"}`
    );

    for (const [index, src] of slides.entries()) {
      const slide = createElement("div", "experience-detail-slide");
      const fallback = createElement(
        "span",
        "experience-detail-slide-fallback",
        initials
      );
      fallback.setAttribute("aria-hidden", "true");
      slide.appendChild(fallback);

      if (src) {
        const img = createElement("img", "experience-detail-slide-image");
        img.alt =
          slides.length > 1
            ? `${experience.title} — imagen ${index + 1}`
            : experience.title || "";
        img.loading = index === 0 ? "eager" : "lazy";
        img.addEventListener("error", () => {
          slide.classList.add("is-offline");
        });
        img.addEventListener("load", () => {
          slide.classList.remove("is-offline");
        });
        img.src = src;
        slide.appendChild(img);
      } else {
        slide.classList.add("is-offline");
      }

      galleryEl.appendChild(slide);
    }

    if (slides.length > 1) {
      galleryDotsEl.hidden = false;
      for (const [index] of slides.entries()) {
        const dot = createElement("button", "experience-detail-gallery-dot");
        dot.type = "button";
        dot.setAttribute(
          "aria-label",
          `Ver imagen ${index + 1} de ${slides.length}`
        );
        if (index === 0) {
          dot.classList.add("is-active");
          dot.setAttribute("aria-current", "true");
        }
        dot.addEventListener("click", () => {
          galleryEl.scrollTo({
            left: galleryEl.clientWidth * index,
            behavior: "smooth",
          });
        });
        galleryDotsEl.appendChild(dot);
        galleryDots.push(dot);
      }
    } else {
      galleryDotsEl.hidden = true;
    }

    galleryEl.scrollLeft = 0;
    updateGalleryDots();
  }

  galleryEl.addEventListener(
    "scroll",
    () => {
      updateGalleryDots();
    },
    { passive: true }
  );

  function renderStops(experience) {
    stopsListEl.replaceChildren();

    const stops = [...(experience.stops || [])].sort(
      (a, b) => Number(a.order) - Number(b.order)
    );

    for (const [index, stop] of stops.entries()) {
      const item = createElement("li", "experience-stop");
      item.dataset.stopId = stop.id || "";
      if (stop.qrKey) item.dataset.qrKey = stop.qrKey;
      if (stop.coords) {
        item.dataset.lat = String(stop.coords.lat);
        item.dataset.lng = String(stop.coords.lng);
      }
      if (stop.hint) item.dataset.hint = stop.hint;

      const badge = createElement(
        "span",
        "experience-stop-badge",
        String(stop.order)
      );
      if (index === 0) badge.classList.add("is-first");
      badge.setAttribute("aria-hidden", "true");

      const body = createElement("div", "experience-stop-body");
      const head = createElement("div", "experience-stop-head");
      head.appendChild(
        createElement("h3", "experience-stop-title", stop.title)
      );

      if (stop.hasAR) {
        const arBadge = createElement(
          "span",
          "experience-stop-ar",
          "QR • AR"
        );
        if (stop.hint) arBadge.title = stop.hint;
        head.appendChild(arBadge);
      }

      body.appendChild(head);
      body.appendChild(
        createElement("p", "experience-stop-summary", stop.summary)
      );

      item.append(badge, body);
      stopsListEl.appendChild(item);
    }
  }

  function clearRedemptionError() {
    if (!redemptionStatusEl.classList.contains("is-error")) return;

    redemptionStatusEl.textContent = "4 caracteres";
    redemptionStatusEl.classList.remove("is-error");
    for (const input of redemptionCodeInputs) {
      input.removeAttribute("aria-invalid");
    }
  }

  function closeRedemptionBubble({ restoreFocus = false } = {}) {
    redemptionLayerEl.classList.remove("is-open");
    redemptionLayerEl.setAttribute("aria-hidden", "true");
    if (restoreFocus) startRouteBtn.focus();
  }

  function openRedemptionBubble(experience) {
    const action = getPrimaryAction(experience);
    redemptionMessageEl.textContent =
      action.message ||
      "Esta experiencia requiere un código de acceso. Acércate al centro cultural para adquirir tu entrada.";

    for (const input of redemptionCodeInputs) {
      input.value = "";
      input.removeAttribute("aria-invalid");
    }

    redemptionStatusEl.textContent = "4 caracteres";
    redemptionStatusEl.classList.remove("is-error", "is-success");
    redemptionLayerEl.classList.add("is-open");
    redemptionLayerEl.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => redemptionCodeInputs[0]?.focus());
  }

  for (const [index, input] of redemptionCodeInputs.entries()) {
    input.addEventListener("input", () => {
      const cleanValue = input.value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 1);

      input.value = cleanValue;

      if (cleanValue && index < redemptionCodeInputs.length - 1) {
        redemptionCodeInputs[index + 1].focus();
      }

      clearRedemptionError();
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !input.value && index > 0) {
        event.preventDefault();
        const previousInput = redemptionCodeInputs[index - 1];
        previousInput.value = "";
        previousInput.focus();
        clearRedemptionError();
        return;
      }

      if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        redemptionCodeInputs[index - 1].focus();
      } else if (
        event.key === "ArrowRight" &&
        index < redemptionCodeInputs.length - 1
      ) {
        event.preventDefault();
        redemptionCodeInputs[index + 1].focus();
      }
    });
  }

  redemptionCodeGroupEl?.addEventListener("paste", (event) => {
    const pastedCode = event.clipboardData
      ?.getData("text")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, redemptionCodeInputs.length);

    if (!pastedCode) return;

    event.preventDefault();
    for (const [index, input] of redemptionCodeInputs.entries()) {
      input.value = pastedCode[index] || "";
    }

    const nextIndex = Math.min(
      pastedCode.length,
      redemptionCodeInputs.length - 1
    );
    redemptionCodeInputs[nextIndex]?.focus();
    clearRedemptionError();
  });

  redemptionFormEl.addEventListener("submit", (event) => {
    event.preventDefault();

    const code = redemptionCodeInputs
      .map((input) => input.value.trim().toUpperCase())
      .join("");

    if (!/^[A-Z0-9]{4}$/.test(code)) {
      const firstEmptyIndex = Math.max(
        0,
        redemptionCodeInputs.findIndex((input) => !input.value)
      );

      for (const input of redemptionCodeInputs) {
        input.setAttribute("aria-invalid", "true");
      }
      redemptionStatusEl.textContent = "Ingresa los 4 caracteres de tu código.";
      redemptionStatusEl.classList.add("is-error");
      redemptionStatusEl.classList.remove("is-success");
      redemptionCodeInputs[firstEmptyIndex]?.focus();
      return;
    }

    for (const input of redemptionCodeInputs) {
      input.removeAttribute("aria-invalid");
    }
    redemptionStatusEl.textContent =
      "Código recibido. La validación con la UNSA estará disponible próximamente.";
    redemptionStatusEl.classList.remove("is-error");
    redemptionStatusEl.classList.add("is-success");
  });

  redemptionCloseBtn.addEventListener("click", () => {
    closeRedemptionBubble({ restoreFocus: true });
  });

  redemptionBackdropEl.addEventListener("click", () => {
    closeRedemptionBubble({ restoreFocus: true });
  });

  screenEl.addEventListener("keydown", (event) => {
    if (!redemptionLayerEl.classList.contains("is-open")) return;

    if (event.key === "Escape") {
      closeRedemptionBubble({ restoreFocus: true });
      return;
    }

    if (event.key !== "Tab") return;

    const focusableElements = [
      redemptionCloseBtn,
      ...redemptionCodeInputs,
      redemptionSubmitBtn,
    ].filter(Boolean);

    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  });

  function open(experience) {
    if (!experience) return;

    closeRedemptionBubble();
    currentExperience = experience;
    categoryEl.textContent = experience.category || "";
    titleEl.textContent = experience.title || "";
    durationEl.textContent = experience.duration || "—";
    distanceEl.textContent = experience.distance || "—";
    ratingEl.textContent = formatRating(experience.rating);
    reviewsEl.textContent = experience.reviewsCount
      ? `(${experience.reviewsCount.toLocaleString("es-PE")})`
      : "";
    descriptionEl.textContent = experience.fullDescription || "";

    const primaryAction = getPrimaryAction(experience);
    startRouteBtn.textContent = primaryAction.label;
    startRouteBtn.dataset.actionType = primaryAction.type;

    renderGallery(experience);
    renderStops(experience);

    scrollEl.scrollTop = 0;
    screenEl.setAttribute("aria-hidden", "false");
  }

  function close() {
    closeRedemptionBubble();
    currentExperience = null;
    screenEl.setAttribute("aria-hidden", "true");
  }

  backBtn.addEventListener("click", () => {
    onBack?.();
  });

  startRouteBtn.addEventListener("click", () => {
    if (!currentExperience) return;

    const action = getPrimaryAction(currentExperience);
    if (action.type === "redeem-code") {
      openRedemptionBubble(currentExperience);
      return;
    }

    onStartRoute?.(currentExperience);
  });

  return {
    open,
    close,
    getCurrentExperience: () => currentExperience,
  };
}
