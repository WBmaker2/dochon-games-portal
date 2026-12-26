// Helpers for talking to the RTDB emulator over REST, the same way the app does.
const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000';
const NS = 'demo-dochon-default-rtdb';

export const PROD_DB = 'https://dochon-games-portal-bbdbc-default-rtdb.asia-southeast1.firebasedatabase.app';

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

/** Unsigned token: accepted by the emulator only, never by production. */
export function tokenFor(uid, claims = {}) {
  const iat = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    iss: 'https://securetoken.google.com/demo-dochon',
    aud: 'demo-dochon',
    sub: uid,
    user_id: uid,
    iat,
    exp: iat + 3600,
    auth_time: iat,
    email: `${uid}@dc.es.kr`,
    email_verified: true,
    firebase: { sign_in_provider: 'google.com', identities: {} },
    ...claims
  })}.`;
}

export function emulatorUrl(pathAndQuery) {
  const url = new URL(pathAndQuery, `http://${HOST}`);
  url.searchParams.set('ns', NS);
  return url.toString();
}

/** db(uid) sends requests as that user; db(null) is signed out; db('owner') bypasses rules. */
export function db(uid, claims) {
  const send = async (method, path, body) => {
    const url = new URL(emulatorUrl(`/${path}.json`));
    const headers = { 'Content-Type': 'application/json' };
    if (uid === 'owner') headers.Authorization = 'Bearer owner';
    else if (uid) url.searchParams.set('auth', tokenFor(uid, claims));
    const res = await realFetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, ok: res.ok, data: await res.json().catch(() => null) };
  };
  return {
    get: (path) => send('GET', path),
    put: (path, body) => send('PUT', path, body),
    patch: (path, body) => send('PATCH', path, body),
    post: (path, body) => send('POST', path, body),
    remove: (path) => send('DELETE', path)
  };
}

export const realFetch = globalThis.fetch;

export const resetDb = () => db('owner').put('', null);
