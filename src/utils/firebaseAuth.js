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
