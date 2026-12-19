// Shared WebRTC ICE config, 4-digit room code utilities, and invite link helpers
// Used by all 5 multiplayer games: snowball, ghoulduel, microkart, piratecoin, schooltag

export const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:global.stun.twilio.com:3478' },
  { urls: 'stun:stun.relay.metered.ca:80' },
  {
    urls: 'turn:global.relay.metered.ca:80',
    username: 'e8dd65b92f3b1e1ae3a37c20',
    credential: 'gVNgSOl87pwvCYLu'
  },
  {
    urls: 'turn:global.relay.metered.ca:80?transport=tcp',
    username: 'e8dd65b92f3b1e1ae3a37c20',
    credential: 'gVNgSOl87pwvCYLu'
  },
  {
    urls: 'turn:global.relay.metered.ca:443',
    username: 'e8dd65b92f3b1e1ae3a37c20',
    credential: 'gVNgSOl87pwvCYLu'
  },
  {
    urls: 'turns:global.relay.metered.ca:443?transport=tcp',
    username: 'e8dd65b92f3b1e1ae3a37c20',
    credential: 'gVNgSOl87pwvCYLu'
  },
  {
    urls: 'turn:openrelay.metered.ca:80',
    username: 'openrelaypublic',
    credential: 'openrelaypublic'
  },
  {
    urls: 'turn:openrelay.metered.ca:80?transport=tcp',
    username: 'openrelaypublic',
    credential: 'openrelaypublic'
  },
  {
    urls: 'turn:openrelay.metered.ca:443',
    username: 'openrelaypublic',
    credential: 'openrelaypublic'
  },
  {
    urls: 'turns:openrelay.metered.ca:443?transport=tcp',
    username: 'openrelaypublic',
    credential: 'openrelaypublic'
  }
];

export function buildIceServers(env = import.meta.env) {
  const customUrl = String(env?.VITE_TURN_URL || '').trim();
  const customUser = String(env?.VITE_TURN_USERNAME || '').trim();
  const customCred = String(env?.VITE_TURN_CREDENTIAL || '').trim();

  if (customUrl) {
    const customEntry = { urls: customUrl };
    if (customUser) customEntry.username = customUser;
    if (customCred) customEntry.credential = customCred;
    return [customEntry, ...DEFAULT_ICE_SERVERS];
  }
  return DEFAULT_ICE_SERVERS;
}

export function hasCustomTurnConfig(env = import.meta.env) {
  return Boolean(String(env?.VITE_TURN_URL || '').trim());
}

export function getTurnDiagnostics(env = import.meta.env) {
  const url = String(env?.VITE_TURN_URL || '').trim();
  const hasCredentials = Boolean(
    String(env?.VITE_TURN_USERNAME || '').trim() &&
    String(env?.VITE_TURN_CREDENTIAL || '').trim()
  );
  if (!url) {
    return {
      configured: false,
      mode: 'public-fallback',
      hasCredentials: false,
      usesTls: false
    };
  }
  return {
    configured: true,
    mode: 'custom-turn',
    hasCredentials,
    usesTls: /^turns:/i.test(url)
  };
}

/**
 * Exponential backoff reconnect scheduler for transient classroom Wi-Fi drops.
 */
export function createReconnectScheduler({
  maxAttempts = 4,
  baseDelayMs = 1000,
  maxDelayMs = 15000
} = {}) {
  let attempt = 0;
  let timerId = null;

  return {
    getAttempts: () => attempt,
    reset: () => {
      attempt = 0;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    },
    cancel: () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    },
    schedule: (onRetry, onExhausted) => {
      if (attempt >= maxAttempts) {
        if (typeof onExhausted === 'function') onExhausted(attempt);
        return false;
      }
      const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      attempt += 1;
      const currentAttempt = attempt;
      if (timerId !== null) clearTimeout(timerId);
      timerId = setTimeout(() => {
        timerId = null;
        if (typeof onRetry === 'function') onRetry(currentAttempt, delay);
      }, delay);
      return true;
    }
  };
}

/**
 * Deterministic host migration election: picks the earliest non-spectator remaining guest.
 */
export function electNextHost(players = [], departedHostId = 'host') {
  if (!Array.isArray(players) || players.length === 0) return null;
  const candidates = players.filter(
    (p) => p && p.id && p.id !== departedHostId && !p.isHost && !p.spectator
  );
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const tA = Number(a.joinedAt || a.createdAt || 0);
    const tB = Number(b.joinedAt || b.createdAt || 0);
    if (tA !== tB) return tA - tB;
    return String(a.id).localeCompare(String(b.id));
  });
  return candidates[0];
}

export const ICE_SERVERS = buildIceServers();

export const P2P_HANDSHAKE_TIMEOUT_MS = 4000;

export const RTC_CONFIG = {
  iceServers: ICE_SERVERS,
  iceCandidatePoolSize: 2
};

export function generateRoomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function sanitizeRoomCode(rawCode, fallback = '0000') {
  const digits = String(rawCode || '').replace(/[^0-9]/g, '');
  if (!digits) return fallback;
  return digits.padStart(4, '0').slice(0, 4);
}

export function buildRoomInviteUrl(gameId, roomCode, baseHref) {
  const href = baseHref || (typeof window !== 'undefined' ? window.location.href : 'https://localhost/');
  const url = new URL(href);
  if (gameId) url.searchParams.set('game', gameId);
  if (roomCode) url.searchParams.set('room', sanitizeRoomCode(roomCode));
  return url.toString();
}

export function readRoomInviteCode(search) {
  try {
    const query = search !== undefined ? search : (typeof window !== 'undefined' ? window.location.search : '');
    const room = new URLSearchParams(query).get('room');
    return room && /^\d{4}$/.test(room) ? room : '';
  } catch {
    return '';
  }
}
