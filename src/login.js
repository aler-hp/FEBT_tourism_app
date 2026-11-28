const STORAGE_KEY = "chaskix_user";

const DEFAULT_CITY = "Arequipa";
const GUEST_NAME = "Explorador";

function normalizeDisplayName(rawIdentity) {
  const localPart = String(rawIdentity || "")
    .trim()
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .trim();

  if (!localPart) return GUEST_NAME;
  return localPart.charAt(0).toUpperCase() + localPart.slice(1);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === "string" && parsed.name.trim()) {
      return {
        ...parsed,
        name: parsed.name.trim(),
        city: parsed.city || DEFAULT_CITY,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveUser(user) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function clearStoredUser() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Wires Display 4 Login form & guest access with lightweight localStorage mock auth.
 * Any credentials are accepted; guest access creates the same prototype session.
 * @param {{ onAuthenticated: (user: { name: string, city: string, mode: string }) => void }} handlers
 */
export function createLoginController({ onAuthenticated }) {
  const formEl = document.getElementById("login-form");
  const usernameInput = document.getElementById("login-username");
  const passwordInput = document.getElementById("login-password");
  const guestBtn = document.getElementById("guest-login-btn");

  function completeLogin(user) {
    const session = {
      name: user.name || GUEST_NAME,
      city: user.city || DEFAULT_CITY,
      mode: user.mode || "guest",
    };

    saveUser(session);
    passwordInput.value = "";
    onAuthenticated(session);
  }

  formEl.addEventListener("submit", (event) => {
    event.preventDefault();
    const rawIdentity = usernameInput.value.trim();

    completeLogin({
      name: normalizeDisplayName(rawIdentity),
      city: DEFAULT_CITY,
      mode: rawIdentity ? "member" : "guest",
    });
  });

  guestBtn.addEventListener("click", () => {
    completeLogin({
      name: GUEST_NAME,
      city: DEFAULT_CITY,
      mode: "guest",
    });
  });
}
