import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const mockupsDir = path.join(projectRoot, "mockups");
const viewport = { width: 390, height: 844 };
const scannerBackground = "images/experiences/santa%20catalina.jpg";

const expectedFiles = [
  "01-login.png",
  "02-home.png",
  "03-experience-detail.png",
  "03b-experience-detail-scrolled.png",
  "04-scanner.png",
  "05-info-overlay.png",
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForVisibleImages(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;

    const visibleImages = Array.from(document.images).filter((image) => {
      const rect = image.getBoundingClientRect();
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < window.innerHeight &&
        rect.right > 0 &&
        rect.left < window.innerWidth
      );
    });

    await Promise.all(
      visibleImages.map(
        (image) =>
          new Promise((resolve) => {
            if (image.complete) {
              resolve();
              return;
            }

            let timer;
            const done = () => {
              clearTimeout(timer);
              resolve();
            };
            timer = setTimeout(done, 4000);
            image.addEventListener("load", done, { once: true });
            image.addEventListener("error", done, { once: true });
          })
      )
    );

    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  });

  await sleep(350);
}

async function capture(page, fileName) {
  const filePath = path.join(mockupsDir, fileName);
  await page.screenshot({
    path: filePath,
    animations: "disabled",
    caret: "hide",
  });
  console.log(`Captured ${fileName}`);
}

async function prepareScannerMock(page) {
  await page.evaluate(async (backgroundUrl) => {
    const app = document.getElementById("app");
    const reader = document.getElementById("reader");
    if (!app || !reader) throw new Error("Scanner view was not found");

    await new Promise((resolve) => {
      const image = new Image();
      let timer;
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      timer = setTimeout(done, 4000);
      image.onload = done;
      image.onerror = done;
      image.src = backgroundUrl;
    });

    app.dataset.tab = "scanner";
    app.dataset.state = "scanning";
    app.dataset.camera = "active";

    reader.style.backgroundImage = `linear-gradient(rgba(28, 29, 33, 0.18), rgba(28, 29, 33, 0.18)), url("${backgroundUrl}")`;
    reader.style.backgroundSize = "cover";
    reader.style.backgroundPosition = "center";
    reader.style.backgroundRepeat = "no-repeat";
    reader.querySelectorAll("video, canvas").forEach((element) => {
      element.style.visibility = "hidden";
    });
  }, scannerBackground);

  await sleep(450);
}

function readPngDimensions(buffer) {
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

let server;
let browser;

try {
  await fs.mkdir(mockupsDir, { recursive: true });

  for (const entry of await fs.readdir(mockupsDir)) {
    if (entry.toLowerCase().endsWith(".png")) {
      await fs.unlink(path.join(mockupsDir, entry));
    }
  }

  server = await createServer({
    root: projectRoot,
    logLevel: "silent",
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: false,
    },
  });
  await server.listen();

  const address = server.httpServer?.address();
  const port =
    address && typeof address === "object" ? address.port : 5173;
  const baseUrl = `http://127.0.0.1:${port}`;

  console.log(`Starting mockup capture against ${baseUrl}`);

  browser = await chromium.launch({
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  });

  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: "es-PE",
    colorScheme: "light",
  });

  try {
    await context.grantPermissions(["camera"], { origin: baseUrl });
  } catch {
    // The fake media flags still cover headless camera access.
  }

  const page = await context.newPage();
  page.setDefaultTimeout(20000);

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });

  await page.waitForFunction(() => {
    const app = document.getElementById("app");
    return (
      app?.dataset.auth === "unauthenticated" &&
      getComputedStyle(document.getElementById("login-screen")).display !==
        "none"
    );
  });
  await waitForVisibleImages(page);
  await capture(page, "01-login.png");

  await page.click("#guest-login-btn");
  await page.waitForFunction(() => {
    const app = document.getElementById("app");
    return app?.dataset.auth === "authenticated" && app?.dataset.tab === "home";
  });
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#experience-carousel .exp-card").length === 4
  );
  await waitForVisibleImages(page);
  await capture(page, "02-home.png");

  await page.click('[data-experience-id="conoce-la-unsa"]');
  await page.waitForFunction(() => {
    const app = document.getElementById("app");
    return (
      app?.dataset.tab === "experience" &&
      app?.dataset.auth === "authenticated"
    );
  });
  await page.waitForSelector("#experience-detail-title", {
    state: "visible",
  });
  await waitForVisibleImages(page);
  await sleep(350);
  await capture(page, "03-experience-detail.png");

  await page.evaluate(() => {
    const scroller = document.getElementById("experience-detail-scroll");
    if (!scroller) throw new Error("Experience detail scroller was not found");
    scroller.scrollTop = scroller.scrollHeight;
  });
  await sleep(350);
  await capture(page, "03b-experience-detail-scrolled.png");

  await page.click("#experience-detail-back");
  await page.waitForFunction(
    () =>
      document.getElementById("app")?.dataset.tab === "home" &&
      getComputedStyle(document.getElementById("home-screen")).display !==
        "none"
  );

  await page.click("#nav-scan-btn");
  await page.waitForFunction(
    () => document.getElementById("app")?.dataset.tab === "scanner"
  );
  await sleep(1400);
  await prepareScannerMock(page);
  await capture(page, "04-scanner.png");

  await page.click("#simulate-btn");
  await page.waitForFunction(() => {
    const sheet = document.getElementById("info-sheet");
    return (
      document.getElementById("app")?.dataset.state === "detected" &&
      sheet?.classList.contains("is-open")
    );
  });
  await waitForVisibleImages(page);
  await sleep(500);
  await capture(page, "05-info-overlay.png");

  const scanAnotherCount = await page
    .getByText("Scan Another", { exact: true })
    .count();

  const results = [];
  for (const fileName of expectedFiles) {
    const filePath = path.join(mockupsDir, fileName);
    const buffer = await fs.readFile(filePath);
    if (buffer.length === 0) {
      throw new Error(`${fileName} was created with zero bytes`);
    }
    const { width, height } = readPngDimensions(buffer);
    results.push({
      file: fileName,
      width,
      height,
      sizeKB: Math.round(buffer.length / 1024),
    });
  }

  console.log(`Mockups written to ${mockupsDir}`);
  for (const result of results) {
    console.log(
      `- ${result.file}: ${result.width}x${result.height}, ${result.sizeKB} KB`
    );
  }

  if (scanAnotherCount === 0) {
    console.log(
      'Note: the current UI has no "Scan Another" button; the info page is captured with its top-left back arrow instead.'
    );
  }
} finally {
  await browser?.close();
  await server?.close();
}
