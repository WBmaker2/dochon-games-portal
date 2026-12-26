#!/usr/bin/env node
// Checks the Firebase console settings the school login needs (docs/SCHOOL_LOGIN_SETUP.md).
// Publishing the site or the database rules without them would lock everyone out.
const SITE_DOMAIN = 'wbmaker2.github.io';
const API = 'https://identitytoolkit.googleapis.com/v1';

function stop(message) {
  console.error(`::error::${message} docs/SCHOOL_LOGIN_SETUP.md를 참고해 설정한 뒤 다시 실행해 주세요.`);
  process.exit(1);
}

const apiKey = String(process.env.VITE_FIREBASE_API_KEY || '').trim();
if (!apiKey) stop('VITE_FIREBASE_API_KEY가 등록되지 않았습니다.');
const key = encodeURIComponent(apiKey);

const configRes = await fetch(`${API}/projects?key=${key}`);
const config = await configRes.json().catch(() => ({}));
if (!configRes.ok) stop(`Firebase 설정을 읽지 못했습니다 (${config?.error?.message || configRes.status}).`);
if (!config.authorizedDomains?.includes(SITE_DOMAIN)) {
  stop(`Firebase 승인된 도메인에 ${SITE_DOMAIN}이 없습니다.`);
}

const googleRes = await fetch(`${API}/accounts:createAuthUri?key=${key}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ providerId: 'google.com', continueUri: `https://${SITE_DOMAIN}/dochon-games-portal/` })
});
const google = await googleRes.json().catch(() => ({}));
if (!googleRes.ok || !google.authUri) {
  stop(`Google 로그인이 켜져 있지 않습니다 (${google?.error?.message || googleRes.status}).`);
}

console.log('Google 로그인과 승인된 도메인을 확인했습니다.');
