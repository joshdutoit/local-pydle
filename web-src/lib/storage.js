const PREFIX = "pydle-local-ui";

function sessionKey(dayKey) {
  return `${PREFIX}:session:${dayKey}`;
}

export function loadSession(dayKey) {
  try {
    const raw = localStorage.getItem(sessionKey(dayKey));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(dayKey, value) {
  try {
    localStorage.setItem(sessionKey(dayKey), JSON.stringify(value));
  } catch {
    return;
  }
}

