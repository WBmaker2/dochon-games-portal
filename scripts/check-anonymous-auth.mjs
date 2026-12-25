#!/usr/bin/env node
// Signs in anonymously once and removes the test account again.
// Exits with an error when players could not sign in, so stricter rules are not published too early.
const API = 'https://identitytoolkit.googleapis.com/v1';
const key = String(process.env.FIREBASE_API_KEY || '').trim();

function stop(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

async function call(method, body) {
  const res = await fetch(`${API}/accounts:${method}?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: 'https://wbmaker2.github.io/dochon-games-portal/' },
    body: JSON.stringify(body)
  });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

if (!key) stop('VITE_FIREBASE_API_KEY가 없어 규칙을 배포하지 않습니다. docs/ANONYMOUS_AUTH_SETUP.md를 참고하세요.');

const signUp = await call('signUp', { returnSecureToken: true });
if (!signUp.ok || !signUp.data.idToken) {
  stop(`익명 로그인이 되지 않아 규칙을 배포하지 않습니다 (${signUp.data?.error?.message || '응답 없음'}). Firebase 콘솔에서 익명 로그인을 켜 주세요.`);
}
const removed = await call('delete', { idToken: signUp.data.idToken });
if (!removed.ok) console.log('::warning::시험용 익명 계정을 지우지 못했습니다.');
console.log('Anonymous sign-in works.');
