import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  isFirebaseAuthConfigured,
  signInAdminWithEmail,
  getStoredAdminSession,
  clearAdminSession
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
