// Lightweight Firebase Auth REST client (zero external SDK bundle overhead)
// Uses Firebase Identity Toolkit REST API with VITE_FIREBASE_API_KEY.

const AUTH_SESSION_KEY = 'dochon_admin_auth';
const IDENTITY_TOOLKIT_BASE = 'https://identitytoolkit.googleapis.com/v1';

export function getFirebaseApiKey(env = import.meta.env) {
  return String(env?.VITE_FIREBASE_API_KEY || '').trim();
}

export function isFirebaseAuthConfigured(env = import.meta.env) {
  return Boolean(getFirebaseApiKey(env));
}

export function getStoredAdminSession(nowMs = Date.now()) {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.idToken || !parsed.expiresAt) return null;
    if (nowMs >= Number(parsed.expiresAt) - 60000) {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearAdminSession() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

export async function signInAdminWithEmail(email, password, env = import.meta.env) {
  const apiKey = getFirebaseApiKey(env);
  if (!apiKey) {
    throw new Error('Firebase 인증 설정(VITE_FIREBASE_API_KEY)이 구성되지 않았습니다.');
  }

  const cleanEmail = String(email || '').trim();
  const cleanPassword = String(password || '');
  if (!cleanEmail || !cleanPassword) {
    throw new Error('이메일과 비밀번호를 모두 입력해 주세요.');
  }

  const res = await fetch(
    `${IDENTITY_TOOLKIT_BASE}/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        password: cleanPassword,
        returnSecureToken: true
      })
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.idToken) {
    const code = data?.error?.message || '';
    if (code.includes('INVALID_LOGIN_CREDENTIALS') || code.includes('INVALID_PASSWORD') || code.includes('EMAIL_NOT_FOUND')) {
      throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
    }
    if (code.includes('TOO_MANY_ATTEMPTS')) {
      throw new Error('로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error('관리자 인증에 실패했습니다.');
  }

  const expiresInSec = Number(data.expiresIn) || 3600;
  const session = {
    idToken: data.idToken,
    uid: data.localId || '',
    email: data.email || cleanEmail,
    expiresAt: Date.now() + expiresInSec * 1000
  };

  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage error
  }

  return session;
}

// --- Anonymous sign-in for players (no name, email or password involved) ---
// database.rules.json uses the resulting uid to tell a room's host and guests apart.

const ANON_SESSION_KEY = 'dochon_anon_auth';
const SECURE_TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';
const ANON_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const ANON_RETRY_AFTER_MS = 30000;
const ANON_REQUEST_TIMEOUT_MS = 8000;

let anonSession = null;
let anonRequest = null;
let anonRetryAt = 0;

function readAnonSession() {
  if (anonSession) return anonSession;
  try {
    const parsed = JSON.parse(localStorage.getItem(ANON_SESSION_KEY) || 'null');
    if (parsed?.uid && parsed?.idToken && parsed?.refreshToken) anonSession = parsed;
  } catch {
    // Ignore storage error
  }
  return anonSession;
}

function saveAnonSession({ uid, idToken, refreshToken, expiresIn }) {
  anonSession = {
    uid,
    idToken,
    refreshToken,
    expiresAt: Date.now() + (Number(expiresIn) || 3600) * 1000
  };
  try {
    localStorage.setItem(ANON_SESSION_KEY, JSON.stringify(anonSession));
  } catch {
    // Ignore storage error
  }
  return anonSession;
}

/** Forget the anonymous identity on this device. */
export function resetAnonymousAuth() {
  anonSession = null;
  anonRequest = null;
  anonRetryAt = 0;
  try {
    localStorage.removeItem(ANON_SESSION_KEY);
  } catch {
    // Ignore storage error
  }
}

async function postAuth(url, contentType, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body,
    signal: AbortSignal.timeout(ANON_REQUEST_TIMEOUT_MS)
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data, code: data?.error?.message || '' };
}

async function requestAnonSession(apiKey) {
  const key = encodeURIComponent(apiKey);
  const saved = readAnonSession();

  if (saved) {
    const refreshed = await postAuth(
      `${SECURE_TOKEN_URL}?key=${key}`,
      'application/x-www-form-urlencoded',
      new URLSearchParams({ grant_type: 'refresh_token', refresh_token: saved.refreshToken }).toString()
    );
    if (refreshed.ok && refreshed.data.id_token) {
      return saveAnonSession({
        uid: refreshed.data.user_id,
        idToken: refreshed.data.id_token,
        refreshToken: refreshed.data.refresh_token,
        expiresIn: refreshed.data.expires_in
      });
    }
    const accountGone = /USER_NOT_FOUND|USER_DISABLED|TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|PROJECT_NUMBER_MISMATCH/.test(refreshed.code);
    if (!accountGone) throw new Error(refreshed.code || `HTTP ${refreshed.status}`);
    anonSession = null;
  }

  const created = await postAuth(
    `${IDENTITY_TOOLKIT_BASE}/accounts:signUp?key=${key}`,
    'application/json',
    JSON.stringify({ returnSecureToken: true })
  );
  if (!created.ok || !created.data.idToken) {
    throw new Error(created.code || `HTTP ${created.status}`);
  }
  return saveAnonSession({
    uid: created.data.localId,
    idToken: created.data.idToken,
    refreshToken: created.data.refreshToken,
    expiresIn: created.data.expiresIn
  });
}

/**
 * Anonymous identity of this device: { uid, idToken }, or null when sign-in is
 * not configured or unavailable. Never throws; callers then send plain requests
 * and the database rules decide.
 */
export async function getAnonymousAuth(env = import.meta.env) {
  const apiKey = getFirebaseApiKey(env);
  if (!apiKey) return null;

  const saved = readAnonSession();
  const now = Date.now();
  if (saved && now < saved.expiresAt - ANON_REFRESH_MARGIN_MS) {
    return { uid: saved.uid, idToken: saved.idToken };
  }

  if (!anonRequest && now >= anonRetryAt) {
    anonRequest = requestAnonSession(apiKey)
      .catch((err) => {
        anonRetryAt = Date.now() + ANON_RETRY_AFTER_MS;
        console.warn('[Auth] Anonymous sign-in unavailable:', err.message);
      })
      .finally(() => {
        anonRequest = null;
      });
  }
  if (anonRequest) await anonRequest;

  return anonSession && Date.now() < anonSession.expiresAt
    ? { uid: anonSession.uid, idToken: anonSession.idToken }
    : null;
}
