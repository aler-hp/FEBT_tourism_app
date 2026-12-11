import "@google/model-viewer";
import "./theme.css";
import "./style.css";
import items from "./data/items.json";
import { createQrScanner } from "./scanner.js";
import { createUiController } from "./ui.js";
import { createHomeController } from "./home.js";
import { createExperienceDetailController } from "./experience-detail.js";
import { createExperienceMapController } from "./experience-map.js";
import {
  clearStoredUser,
  createLoginController,
  getStoredUser,
} from "./login.js";

const appEl = document.getElementById("app");
const startBtn = document.getElementById("start-btn");
const retryBtn = document.getElementById("retry-btn");
const simulateBtn = document.getElementById("simulate-btn");
const logoutBtn = document.getElementById("logout-btn");
const navScanBtn = document.getElementById("nav-scan-btn");
const errorMessageEl = document.getElementById("error-message");
const navButtons = Array.from(document.querySelectorAll("#bottom-nav [data-nav-tab]"));

const scanner = createQrScanner("reader");

let currentTab = "home";
let currentState = "start";
let preSimulatedState = "start";
let detailReturnTab = "home";
let activeItem = null;

function setState(nextState) {
  currentState = nextState;
  appEl.dataset.state = nextState;
}

function setActiveTabUi(nextTab) {
  currentTab = nextTab;
  appEl.dataset.tab = nextTab;

  for (const btn of navButtons) {
    if (btn.dataset.navTab === nextTab) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  }
}

function restoreBackgroundState() {
  if (currentTab === "scanner" && scanner.isActive()) {
    scanner.resume();
    setState("scanning");
    return;
  }

  setState(preSimulatedState === "error" ? "error" : "start");
}

const ui = createUiController({
  onBackToScan: () => {
    activeItem = null;
    restoreBackgroundState();
  },
  onMinimizeSheet: () => {
    restoreBackgroundState();
  },
  onExpandSheet: () => {
    if (!activeItem) return;
    if (currentTab === "scanner" && scanner.isActive()) {
      scanner.pause();
    }
    setState("detected");
    ui.openInfoSheet(activeItem, { preserveAudio: true });
  },
  onArSessionStarted: () => {
    if (currentTab === "scanner" && scanner.isActive()) {
      scanner.stop().catch(() => {
        // AR can still launch if the camera was already released.
      });
      appEl.dataset.camera = "inactive";
    }
  },
});

const experienceMap = createExperienceMapController({
  onBack: () => {
    experienceMap.close();
  },
  onScanQr: () => {
    experienceMap.close();
    experienceDetail.close();
    switchTab("scanner");
  },
});

const experienceDetail = createExperienceDetailController({
  onBack: () => {
    closeExperienceDetail();
  },
  onStartRoute: (experience) => {
    const action = experience.primaryAction;

    if (action?.type === "purchase") {
      ui.showNotice(
        action.message || "La compra de entradas estará disponible pronto.",
        { durationMs: 3800 }
      );
      return;
    }

    if (experience.mapImage) {
      experienceMap.open(experience);
      return;
    }

    ui.showNotice(`Mapa de ${experience.title}: próximamente`, {
      durationMs: 2800,
    });
  },
});

const home = createHomeController({
  onOpenItem: (itemKey) => {
    handleQrDetected(itemKey);
  },
  onOpenExperience: (experience) => {
    openExperienceDetail(experience);
  },
});

function handleAuthenticated(user) {
  home.setUser(user);
  appEl.dataset.auth = "authenticated";
  setActiveTabUi("home");
  setState("start");
}

createLoginController({
  onAuthenticated: handleAuthenticated,
});

async function openExperienceDetail(experience) {
  if (!experience) return;

  detailReturnTab = currentTab;
  experienceMap.close();
  ui.hideToast({ triggerCallback: false });

  if (currentTab === "scanner" && scanner.isActive()) {
    try {
      await scanner.stop();
    } catch {
      // ignore stop error before opening the detail view
    }
    appEl.dataset.camera = "inactive";
  }

  experienceDetail.open(experience);
  setActiveTabUi("experience");
  setState("start");
}

function closeExperienceDetail() {
  if (currentTab !== "experience") return;

  experienceMap.close();
  experienceDetail.close();
  setActiveTabUi(detailReturnTab);
  setState("start");
}

function handleQrDetected(decodedText) {
  const key = String(decodedText || "").trim();

  if (Object.hasOwn(items, key)) {
    activeItem = { ...items[key], key };
    home.recordVisitedItem(key, activeItem);

    if (currentTab === "scanner" && scanner.isActive()) {
      preSimulatedState = "scanning";
      scanner.pause();
    } else {
      preSimulatedState = currentState === "error" ? "error" : "start";
    }

    setState("detected");
    ui.openInfoSheet(activeItem);
    return;
  }

  // Unrecognized QR fallback: notify briefly and resume scanning after 2.5s.
  if (currentTab === "scanner" && scanner.isActive()) {
    scanner.pause();
  }

  ui.showToast(
    decodedText,
    () => {
      if (currentTab === "scanner" && scanner.isActive()) {
        scanner.resume();
        setState("scanning");
      }
    },
    2500
  );
}

async function beginCameraScan(triggerBtn) {
  const originalLabel = triggerBtn.textContent;
  triggerBtn.disabled = true;
  triggerBtn.textContent = "Starting Camera…";
  ui.hideToast({ triggerCallback: false });

  try {
    await scanner.start(handleQrDetected);
    if (currentTab !== "scanner" || appEl.dataset.auth !== "authenticated") {
      await scanner.stop();
      appEl.dataset.camera = "inactive";
      return;
    }
    appEl.dataset.camera = "active";
    setState("scanning");
  } catch (error) {
    if (currentTab !== "scanner" || appEl.dataset.auth !== "authenticated") {
      return;
    }
    appEl.dataset.camera = "inactive";
    errorMessageEl.textContent =
      error?.message || "Unable to access the camera.";
    setState("error");
  } finally {
    triggerBtn.disabled = false;
    triggerBtn.textContent = originalLabel;
  }
}

async function switchTab(nextTab) {
  if (nextTab === currentTab) return;

  const previousTab = currentTab;
  setActiveTabUi(nextTab);
  ui.hideToast({ triggerCallback: false });

  if (previousTab === "scanner" && scanner.isActive()) {
    try {
      await scanner.stop();
    } catch {
      // ignore stop error on tab switch
    }
    appEl.dataset.camera = "inactive";
    setState("start");
  }

  if (nextTab === "scanner") {
    beginCameraScan(startBtn);
  }
}

async function handleLogout() {
  clearStoredUser();
  activeItem = null;
  ui.resetAudio();
  ui.closeInfoSheet();
  ui.hideToast({ triggerCallback: false });

  if (scanner.isActive()) {
    try {
      await scanner.stop();
    } catch {
      // ignore stop error on logout
    }
  }

  appEl.dataset.camera = "inactive";
  appEl.dataset.auth = "unauthenticated";
  setActiveTabUi("home");
  setState("start");
}

for (const btn of navButtons) {
  btn.addEventListener("click", () => {
    switchTab(btn.dataset.navTab);
  });
}

navScanBtn.addEventListener("click", () => {
  if (appEl.dataset.auth !== "authenticated") return;

  if (currentTab === "scanner") {
    if (currentState !== "detected" && !scanner.isActive()) {
      beginCameraScan(startBtn);
    }
    return;
  }

  switchTab("scanner");
});

startBtn.addEventListener("click", () => {
  beginCameraScan(startBtn);
});

retryBtn.addEventListener("click", () => {
  beginCameraScan(retryBtn);
});

simulateBtn.addEventListener("click", () => {
  handleQrDetected("rocoto-relleno");
});

logoutBtn.addEventListener("click", () => {
  handleLogout();
});

// Restore existing mock user session if already logged in
const existingUser = getStoredUser();
if (existingUser) {
  handleAuthenticated(existingUser);
}
