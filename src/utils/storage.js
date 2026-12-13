function removeEntryQuietly(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable; there is nothing else to clean up.
  }
}

export function readStoredText(key, fallback = null) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

export function writeStoredText(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeStoredItem(key) {
  removeEntryQuietly(key);
}

export function readStoredJson(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    // A damaged entry would fail the same way on every reload. Drop it so
    // the caller can continue with its empty state instead of crashing.
    removeEntryQuietly(key);
    return fallback;
  }
}

export function readStoredArray(key, fallback = []) {
  const parsed = readStoredJson(key, fallback);
  return Array.isArray(parsed) ? parsed : fallback;
}

export function readStoredObject(key, fallback = null) {
  const parsed = readStoredJson(key, fallback);
  const isPlainObject =
    parsed !== null && typeof parsed === "object" && !Array.isArray(parsed);
  return isPlainObject ? parsed : fallback;
}

export function writeStoredJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
