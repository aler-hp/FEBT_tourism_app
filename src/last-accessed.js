import items from "./data/items.json";

export const LAST_ACCESSED_STORAGE_KEY = "lastAccessedExperience";
export const LAST_ACCESSED_EVENT = "chaskix:last-accessed";
export const DEFAULT_LAST_ACCESSED_KEY = "rocoto-relleno";

function readStoredLastAccessed() {
  try {
    const raw = localStorage.getItem(LAST_ACCESSED_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const key = typeof parsed.key === "string" ? parsed.key.trim() : "";
    if (!key) return null;

    return { ...parsed, key };
  } catch {
    return null;
  }
}

function writeStoredLastAccessed(payload) {
  try {
    localStorage.setItem(LAST_ACCESSED_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

function createDefaultEntry() {
  const item = items[DEFAULT_LAST_ACCESSED_KEY];
  if (!item) return null;
  return { ...item, key: DEFAULT_LAST_ACCESSED_KEY };
}

/**
 * Returns the most recently opened item, seeding the default when no item
 * has been opened yet.
 */
export function getLastAccessedExperience() {
  const stored = readStoredLastAccessed();
  const fallback = createDefaultEntry();

  if (!stored) {
    if (fallback) writeStoredLastAccessed(fallback);
    return fallback;
  }

  const merged = {
    ...(items[stored.key] || {}),
    ...stored,
    key: stored.key,
  };

  if (!merged.title) {
    if (fallback) writeStoredLastAccessed(fallback);
    return fallback;
  }

  return merged;
}

/**
 * Persists the last opened item and notifies the Home quick-access card.
 * @param {string} itemKey
 * @param {Record<string, unknown>} [metadata]
 */
export function saveLastAccessedExperience(itemKey, metadata = {}) {
  const key = String(itemKey || "").trim();
  if (!key) return null;

  const payload = {
    ...(items[key] || {}),
    ...metadata,
    key,
    accessedAt: new Date().toISOString(),
  };

  writeStoredLastAccessed(payload);
  window.dispatchEvent(
    new CustomEvent(LAST_ACCESSED_EVENT, { detail: payload })
  );
  return payload;
}
