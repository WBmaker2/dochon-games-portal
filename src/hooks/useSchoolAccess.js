import { useEffect, useRef, useState } from 'react';
import { setProfileName } from '../utils/profile';
import { NOT_SCHOOL_ACCOUNT_MESSAGE, getSignInErrorMessage, isSchoolAccount } from '../utils/schoolAccount';

const CONFIRMED_KEY = 'dochon_confirmed_uid'; // sessionStorage: cleared when the tab closes
const LAST_UID_KEY = 'dochon_last_uid';

function readStorage(getStorage, key) {
  try {
    return getStorage().getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(getStorage, key, value) {
  try {
    if (value) getStorage().setItem(key, value);
    else getStorage().removeItem(key);
  } catch {
    // Ignore storage error
  }
}

const tabStorage = () => sessionStorage;
const deviceStorage = () => localStorage;

/**
 * status: 'loading' | 'signedOut' | 'returning' | 'ready'
 *
 * 'returning' means this device remembers an account but nobody has confirmed it in this
 * tab yet. Tablets are shared, so the next student must not slip into the previous
 * student's account without noticing.
 */
export function useSchoolAccess(authClient) {
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');
  const signingInRef = useRef(false);

  const enter = (nextUser) => {
    const lastUid = readStorage(deviceStorage, LAST_UID_KEY);
    if (lastUid && lastUid !== nextUser.uid) setProfileName('');
    writeStorage(deviceStorage, LAST_UID_KEY, nextUser.uid);
    writeStorage(tabStorage, CONFIRMED_KEY, nextUser.uid);
    setUser(nextUser);
    setError('');
    setStatus('ready');
  };

  useEffect(() => authClient.subscribe((nextUser) => {
    if (!nextUser) {
      setUser(null);
      setStatus('signedOut');
    } else if (!isSchoolAccount(nextUser)) {
      setUser(null);
      setError(NOT_SCHOOL_ACCOUNT_MESSAGE);
      setStatus('signedOut');
      authClient.signOut().catch(() => {});
    } else if (signingInRef.current || readStorage(tabStorage, CONFIRMED_KEY) === nextUser.uid) {
      enter(nextUser);
    } else {
      setUser(nextUser);
      setStatus('returning');
    }
  }), [authClient]);

  const signIn = async () => {
    signingInRef.current = true;
    setSigningIn(true);
    setError('');
    try {
      const result = await authClient.signIn();
      // Choosing the remembered account again does not notify the subscriber.
      if (isSchoolAccount(result?.user)) enter(result.user);
    } catch (err) {
      setError(getSignInErrorMessage(err));
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  };

  const signOut = async () => {
    try {
      await authClient.signOut();
      writeStorage(tabStorage, CONFIRMED_KEY, '');
    } catch {
      setError('로그아웃하지 못했어요. 다시 시도해 주세요.');
    }
  };

  return { status, user, signingIn, error, signIn, signOut, continueAsUser: () => enter(user) };
}
