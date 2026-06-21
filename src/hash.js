const SESSION_UUID_KEY = 'napraw-to-session-id';

export async function getSessionFingerprint() {
  const sessionId = getSessionId();
  const payload = [
    navigator.userAgent,
    `${screen.width}x${screen.height}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown',
    sessionId
  ].join('|');
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

function getSessionId() {
  const existing = sessionStorage.getItem(SESSION_UUID_KEY);
  if (existing) return existing;
  const next = crypto.randomUUID();
  sessionStorage.setItem(SESSION_UUID_KEY, next);
  return next;
}
