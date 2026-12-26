// School Google sign-in. The Firebase SDK keeps the sign-in in this browser's storage,
// so a returning student does not have to go through Google again.

import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { SCHOOL_EMAIL_DOMAIN, isSchoolAccount } from './schoolAccount';

const AUTH_DOMAIN = 'dochon-games-portal-bbdbc.firebaseapp.com';
const LEGACY_ANON_SESSION_KEY = 'dochon_anon_auth';

let auth = null;

function getFirebaseApiKey() {
  return String(import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
}

function getSchoolAuth() {
  const apiKey = getFirebaseApiKey();
  if (!auth && apiKey) {
    auth = getAuth(initializeApp({ apiKey, authDomain: AUTH_DOMAIN }));
    try {
      localStorage.removeItem(LEGACY_ANON_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
  }
  return auth;
}

export const schoolAuthClient = {
  isConfigured: () => Boolean(getFirebaseApiKey()),
  subscribe: (callback) => onAuthStateChanged(getSchoolAuth(), callback),
  signIn: () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account', hd: SCHOOL_EMAIL_DOMAIN });
    return signInWithPopup(getSchoolAuth(), provider);
  },
  signOut: () => signOut(getSchoolAuth())
};

/**
 * Identity for database requests: { uid, email, idToken }, or null when nobody is signed in
 * with a school account. Never throws; callers then send plain requests and the
 * database rules refuse them. The SDK renews the token when it is about to expire.
 */
export async function getPlayerAuth() {
  const current = getSchoolAuth();
  if (!current) return null;
  try {
    await current.authStateReady();
    const user = current.currentUser;
    if (!isSchoolAccount(user)) return null;
    return { uid: user.uid, email: user.email, idToken: await user.getIdToken() };
  } catch (err) {
    console.warn('[Auth] School sign-in token unavailable:', err.message);
    return null;
  }
}
