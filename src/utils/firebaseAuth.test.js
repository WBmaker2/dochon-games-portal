import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  isFirebaseAuthConfigured,
  signInAdminWithEmail,
  getStoredAdminSession,
  clearAdminSession,
  getAnonymousAuth,
  resetAnonymousAuth
} from './firebaseAuth';

function makeStorageMock() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

describe('firebaseAuth', () => {
  beforeEach(() => {
    vi.stubGlobal('sessionStorage', makeStorageMock());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('detects whether VITE_FIREBASE_API_KEY is configured', () => {
    expect(isFirebaseAuthConfigured({ VITE_FIREBASE_API_KEY: '' })).toBe(false);
    expect(isFirebaseAuthConfigured({ VITE_FIREBASE_API_KEY: 'AIzaTestKey' })).toBe(true);
  });

  it('signs in via Identity Toolkit REST API and stores session until expiry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        idToken: 'tok_123',
        localId: 'uid_teacher',
        email: 'teacher@dochon.es.kr',
        expiresIn: '3600'
      })
    }));

    const session = await signInAdminWithEmail('teacher@dochon.es.kr', 'secret', {
      VITE_FIREBASE_API_KEY: 'AIzaTestKey'
    });
    expect(session.idToken).toBe('tok_123');
    expect(getStoredAdminSession()?.uid).toBe('uid_teacher');

    // Expired session returns null and clears storage
    expect(getStoredAdminSession(session.expiresAt + 1000)).toBeNull();
  });

  it('throws friendly error on invalid credentials and clears session on logout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } })
    }));

    await expect(
      signInAdminWithEmail('teacher@dochon.es.kr', 'wrong', { VITE_FIREBASE_API_KEY: 'AIzaTestKey' })
    ).rejects.toThrow('이메일 또는 비밀번호가 올바르지 않습니다');

    clearAdminSession();
    expect(getStoredAdminSession()).toBeNull();
  });
});

describe('getAnonymousAuth', () => {
  const env = { VITE_FIREBASE_API_KEY: 'AIzaTestKey' };
  const signUpOk = (uid = 'anon_1') => ({
    ok: true,
    json: async () => ({ idToken: `tok_${uid}`, refreshToken: `ref_${uid}`, localId: uid, expiresIn: '3600' })
  });
  const failed = (message, status = 400) => ({ ok: false, status, json: async () => ({ error: { message } }) });

  beforeEach(() => {
    vi.stubGlobal('localStorage', makeStorageMock());
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    resetAnonymousAuth();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns null without a request when no API key is set', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await getAnonymousAuth({})).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs up once and shares the identity between simultaneous callers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(signUpOk());
    vi.stubGlobal('fetch', fetchMock);
    const [a, b] = await Promise.all([getAnonymousAuth(env), getAnonymousAuth(env)]);
    expect(a).toEqual({ uid: 'anon_1', idToken: 'tok_anon_1' });
    expect(b).toEqual(a);
    expect(await getAnonymousAuth(env)).toEqual(a);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain('accounts:signUp');
  });

  it('refreshes an expiring token and keeps the same uid', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValueOnce(signUpOk()).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id_token: 'tok_new', refresh_token: 'ref_new', user_id: 'anon_1', expires_in: '3600' })
    });
    vi.stubGlobal('fetch', fetchMock);
    await getAnonymousAuth(env);
    vi.advanceTimersByTime(3590 * 1000);
    expect(await getAnonymousAuth(env)).toEqual({ uid: 'anon_1', idToken: 'tok_new' });
    expect(fetchMock.mock.calls[1][0]).toContain('securetoken.googleapis.com');
  });

  it('signs up again when the saved account no longer exists', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(signUpOk('anon_1'))
      .mockResolvedValueOnce(failed('USER_NOT_FOUND'))
      .mockResolvedValueOnce(signUpOk('anon_2')));
    await getAnonymousAuth(env);
    vi.advanceTimersByTime(3590 * 1000);
    expect((await getAnonymousAuth(env)).uid).toBe('anon_2');
  });

  it('returns null and waits before retrying when anonymous sign-in is turned off', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValueOnce(failed('ADMIN_ONLY_OPERATION')).mockResolvedValue(signUpOk());
    vi.stubGlobal('fetch', fetchMock);
    expect(await getAnonymousAuth(env)).toBeNull();
    expect(await getAnonymousAuth(env)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(31000);
    expect((await getAnonymousAuth(env)).uid).toBe('anon_1');
  });
});
