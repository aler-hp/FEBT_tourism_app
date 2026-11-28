import experiences from "./data/experiences.json";
import {
  getLastAccessedExperience,
  LAST_ACCESSED_EVENT,
} from "./last-accessed.js";

// The Experiencias tab is intentionally self-contained: two highlighted journeys.
const PROGRESS_EXPERIENCE_IDS = [
  "conoce-la-unsa",
  "sabores-de-arequipa",
];

function createElement(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

const NAME_STOP_WORDS = new Set(["de", "del", "el", "la", "las", "los", "y"]);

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

function createMediaBox(experience, className, fallbackText = experience.title) {
  const media = createElement("div", className);

  const fallback = createElement("div", "exp-media-fallback");
  fallback.setAttribute("aria-hidden", "true");
  fallback.textContent = fallbackText;
  media.appendChild(fallback);

  if (experience.image) {
    const img = createElement("img", "exp-media-img");
    img.alt = experience.title;
    img.loading = "lazy";
    img.addEventListener("error", () => {
      media.classList.add("is-offline");
    });
    img.addEventListener("load", () => {
      media.classList.remove("is-offline");
    });
    img.src = experience.image;
    media.appendChild(img);
  } else {
    media.classList.add("is-offline");
  }

  return media;
}

/**
 * Creates the Display 3 controller for Home carousel, Buscar filter, and Perfil view.
 * @param {{
 *   onOpenItem: (itemKey: string) => void,
 *   onOpenScanner: () => void,
 *   onOpenExperience: (experience: object) => void
 * }} handlers
 */
export function createHomeController({
  onOpenItem,
  onOpenScanner,
  onOpenExperience,
}) {
  const carouselEl = document.getElementById("experience-carousel");
  const experiencesListEl = document.getElementById("experiences-list");
  const quickAccessCardEl = document.getElementById("quick-access-card");
  const quickAccessThumbEl = document.getElementById("quick-access-thumb");
  const quickAccessImageEl = document.getElementById("quick-access-image");
  const quickAccessFallbackEl = document.getElementById("quick-access-fallback");
  const quickAccessTitleEl = document.getElementById("quick-access-title");
  const quickAccessCategoryEl = document.getElementById("quick-access-category");
  const searchInputEl = document.getElementById("search-input");
  const searchResultsEl = document.getElementById("search-results");
  const profileNameEl = document.getElementById("profile-name");
  const profileLocationEl = document.getElementById("profile-location");
  const profileAvatarEl = document.getElementById("profile-avatar");
  const profileCountEl = document.getElementById("profile-scan-count");
  const profileHistoryEl = document.getElementById("profile-history");

  const visitedItems = [];
  let lastAccessedItem = getLastAccessedExperience();

  function setUser(user) {
    const name = user?.name || "Explorador";
    const city = user?.city || "Arequipa";
    profileNameEl.textContent = name;
    profileLocationEl.textContent = `${city}, Perú`;
    profileAvatarEl.textContent = name.slice(0, 2).toUpperCase();
  }

  function handleExperienceSelect(experience) {
    if (experience.itemKey) {
      onOpenItem(experience.itemKey);
      return;
    }
    onOpenScanner();
  }

  function renderQuickAccess() {
    if (!lastAccessedItem) {
      quickAccessCardEl.hidden = true;
      return;
    }

    quickAccessCardEl.hidden = false;

    const title = lastAccessedItem.title || "Rocoto Relleno";
    const category =
      lastAccessedItem.category || "Gastronomía Tradicional • Arequipa";

    quickAccessTitleEl.textContent = title;
    quickAccessCategoryEl.textContent = category;
    quickAccessFallbackEl.textContent = getInitials(title);
    quickAccessCardEl.setAttribute("aria-label", `Abrir ${title}`);

    if (lastAccessedItem.image) {
      if (quickAccessImageEl.dataset.src !== lastAccessedItem.image) {
        quickAccessImageEl.dataset.src = lastAccessedItem.image;
        quickAccessThumbEl.classList.remove("is-offline");
        quickAccessImageEl.src = lastAccessedItem.image;
      }
      quickAccessImageEl.alt = "";
    } else {
      quickAccessImageEl.removeAttribute("src");
      quickAccessImageEl.dataset.src = "";
      quickAccessThumbEl.classList.add("is-offline");
      quickAccessImageEl.alt = "";
    }
  }

  quickAccessImageEl.addEventListener("error", () => {
    quickAccessThumbEl.classList.add("is-offline");
  });

  quickAccessImageEl.addEventListener("load", () => {
    quickAccessThumbEl.classList.remove("is-offline");
  });

  quickAccessCardEl.addEventListener("click", () => {
    if (!lastAccessedItem?.key) return;
    onOpenItem(lastAccessedItem.key);
  });

  window.addEventListener(LAST_ACCESSED_EVENT, () => {
    lastAccessedItem = getLastAccessedExperience();
    renderQuickAccess();
  });

  function renderCarousel() {
    carouselEl.replaceChildren();

    for (const exp of experiences) {
      const card = createElement("button", "exp-card");
      card.type = "button";
      card.dataset.experienceId = exp.id;
      card.addEventListener("click", () => onOpenExperience(exp));

      const mediaWrap = createMediaBox(
        exp,
        "exp-card-media",
        getInitials(exp.title)
      );
      const badge = createElement("span", "exp-card-badge", exp.badge);
      mediaWrap.appendChild(badge);

      const body = createElement("div", "exp-card-body");
      body.appendChild(createElement("h2", "exp-card-title", exp.title));
      body.appendChild(createElement("p", "exp-card-desc", exp.description));

      card.append(mediaWrap, body);
      carouselEl.appendChild(card);
    }
  }

  function getExperienceProgress(experience) {
    const value = Number(experience.progress);
    if (!Number.isFinite(value)) return 0;
    return Math.min(100, Math.max(0, Math.round(value)));
  }

  function renderExperiences() {
    experiencesListEl.replaceChildren();

    const progressExperiences = PROGRESS_EXPERIENCE_IDS.map((id) =>
      experiences.find((experience) => experience.id === id)
    ).filter(Boolean);

    for (const experience of progressExperiences) {
      const progress = getExperienceProgress(experience);
      const isComplete = progress >= 100;

      const card = createElement("article", "experience-progress-card");
      card.dataset.experienceId = experience.id;
      if (isComplete) card.classList.add("is-complete");

      const head = createElement("div", "experience-progress-head");
      const thumb = createMediaBox(experience, "experience-progress-thumb");

      const meta = createElement("div", "experience-progress-meta");
      meta.appendChild(
        createElement("span", "experience-progress-category", experience.category)
      );
      meta.appendChild(
        createElement("h2", "experience-progress-title", experience.title)
      );

      const percent = createElement(
        "span",
        "experience-progress-percent",
        `${progress}%`
      );

      const description = createElement(
        "p",
        "experience-progress-description",
        experience.description
      );

      const track = createElement("div", "experience-progress-track");
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", `Progreso de ${experience.title}`);
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", String(progress));

      const fill = createElement("span", "experience-progress-fill");
      fill.style.width = `${progress}%`;
      track.appendChild(fill);

      const foot = createElement("div", "experience-progress-foot");
      foot.appendChild(
        createElement(
          "span",
          "experience-progress-status",
          isComplete ? "Completada" : "En progreso"
        )
      );
      foot.appendChild(
        createElement("span", "experience-progress-badge", experience.badge)
      );

      head.append(thumb, meta, percent);
      card.append(head, description, track, foot);
      experiencesListEl.appendChild(card);
    }
  }

  function renderSearchResults(query = "") {
    const normalized = query.trim().toLowerCase();
    const matches = experiences.filter((exp) => {
      if (!normalized) return true;
      return (
        exp.title.toLowerCase().includes(normalized) ||
        exp.category.toLowerCase().includes(normalized) ||
        exp.description.toLowerCase().includes(normalized)
      );
    });

    searchResultsEl.replaceChildren();

    if (matches.length === 0) {
      searchResultsEl.appendChild(
        createElement(
          "p",
          "search-empty",
          `No encontramos experiencias para "${query.trim()}".`
        )
      );
      return;
    }

    for (const exp of matches) {
      const row = createElement("button", "search-item");
      row.type = "button";
      row.addEventListener("click", () => handleExperienceSelect(exp));

      const thumb = createMediaBox(exp, "search-item-thumb");
      const meta = createElement("div", "search-item-meta");
      meta.appendChild(createElement("span", "search-item-cat", exp.category));
      meta.appendChild(createElement("span", "search-item-title", exp.title));
      meta.appendChild(createElement("span", "search-item-badge", exp.badge));

      row.append(thumb, meta);
      searchResultsEl.appendChild(row);
    }
  }

  function renderProfile() {
    profileCountEl.textContent = String(visitedItems.length);
    profileHistoryEl.replaceChildren();

    if (visitedItems.length === 0) {
      profileHistoryEl.appendChild(
        createElement(
          "p",
          "profile-empty",
          "Aún no has explorado experiencias en esta sesión. Escanea un QR o abre Sabores de Arequipa."
        )
      );
      return;
    }

    for (const entry of visitedItems) {
      const itemBtn = createElement("button", "profile-history-item");
      itemBtn.type = "button";
      itemBtn.addEventListener("click", () => onOpenItem(entry.key));

      const info = createElement("div", "profile-history-info");
      info.appendChild(
        createElement("span", "profile-history-cat", entry.category)
      );
      info.appendChild(
        createElement("span", "profile-history-title", entry.title)
      );

      itemBtn.append(
        info,
        createElement("span", "profile-history-cta", "Abrir")
      );
      profileHistoryEl.appendChild(itemBtn);
    }
  }

  function recordVisitedItem(key, item) {
    if (!key || !item) return;
    if (!visitedItems.some((entry) => entry.key === key)) {
      visitedItems.unshift({
        key,
        title: item.title,
        category: item.category,
      });
      renderProfile();
    }
  }

  searchInputEl.addEventListener("input", () => {
    renderSearchResults(searchInputEl.value);
  });

  renderQuickAccess();
  renderCarousel();
  renderExperiences();
  renderSearchResults("");
  renderProfile();

  return {
    recordVisitedItem,
    setUser,
  };
}
