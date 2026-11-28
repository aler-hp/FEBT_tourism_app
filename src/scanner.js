import { Html5Qrcode, Html5QrcodeScannerState } from "html5-qrcode";

const SCAN_CONFIG = {
  fps: 10,
  qrbox: (viewfinderWidth, viewfinderHeight) => {
    const edge = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.64);
    const size = Math.max(120, Math.min(edge, 260));
    return { width: size, height: size };
  },
  disableFlip: false,
};

function isPermissionError(error) {
  const name = error?.name || "";
  const message = String(error?.message || error || "").toLowerCase();
  return (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    message.includes("permission") ||
    message.includes("denied")
  );
}

function classifyCameraError(error) {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "Camera access requires a secure connection (HTTPS or localhost).";
  }

  if (isPermissionError(error)) {
    return "Camera permission was denied. Allow camera access in your browser settings and try again.";
  }

  const name = error?.name || "";
  const message = String(error?.message || error || "").toLowerCase();
  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    message.includes("no camera") ||
    message.includes("not found")
  ) {
    return "No camera was detected on this device.";
  }

  return "Unable to access the camera. Check permissions or try another browser.";
}

/**
 * Creates a controller around Html5Qrcode for Display 1 camera & decoding.
 * @param {string} elementId DOM element ID for the viewfinder container.
 */
export function createQrScanner(elementId) {
  let instance = null;
  let startingPromise = null;

  function ensureInstance() {
    if (!instance) {
      instance = new Html5Qrcode(elementId, { verbose: false });
    }
    return instance;
  }

  function getState() {
    if (!instance) return Html5QrcodeScannerState.NOT_STARTED;
    return instance.getState();
  }

  function isActive() {
    const state = getState();
    return (
      state === Html5QrcodeScannerState.SCANNING ||
      state === Html5QrcodeScannerState.PAUSED
    );
  }

  function pause() {
    if (!instance) return;
    if (instance.getState() === Html5QrcodeScannerState.SCANNING) {
      instance.pause(true);
    }
  }

  function resume() {
    if (!instance) return;
    if (instance.getState() === Html5QrcodeScannerState.PAUSED) {
      instance.resume();
    }
  }

  async function stop() {
    if (!instance) return;
    if (isActive()) {
      await instance.stop();
    }
    instance.clear();
  }

  /**
   * Starts rear camera scanning, falling back to the default camera if unavailable.
   * @param {(decodedText: string) => void} onDetected
   * @returns {Promise<void>}
   */
  async function start(onDetected) {
    if (startingPromise) return startingPromise;

    startingPromise = (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(classifyCameraError(new Error("NotFoundError")));
      }

      const scanner = ensureInstance();
      if (isActive()) {
        await scanner.stop();
      }

      const handleSuccess = (decodedText) => {
        if (scanner.getState() !== Html5QrcodeScannerState.SCANNING) return;
        scanner.pause(true);
        onDetected(decodedText);
      };

      const ignoreFrameError = () => {
        // Per-frame decode misses are expected while aiming at a QR code.
      };

      try {
        await scanner.start(
          { facingMode: "environment" },
          SCAN_CONFIG,
          handleSuccess,
          ignoreFrameError
        );
      } catch (primaryError) {
        if (isPermissionError(primaryError)) {
          throw new Error(classifyCameraError(primaryError));
        }

        // Fallback to the first available camera when a rear camera is missing.
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras || cameras.length === 0) {
            throw new Error("No camera found");
          }
          await scanner.start(
            cameras[0].id,
            SCAN_CONFIG,
            handleSuccess,
            ignoreFrameError
          );
        } catch (fallbackError) {
          throw new Error(classifyCameraError(fallbackError));
        }
      }
    })();

    try {
      await startingPromise;
    } finally {
      startingPromise = null;
    }
  }

  return {
    start,
    pause,
    resume,
    stop,
    isActive,
  };
}
