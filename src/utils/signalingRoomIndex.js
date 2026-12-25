// Pure helpers for parsing and building lightweight p2p_room_index entries

export const ROOM_STALE_MS = 35000;

export function buildRoomIndexPayload({ hostName = '방장', status = 'lobby', guestCount = 0, spectatorCount = 0, heartbeat = Date.now() } = {}) {
  return {
    hostName: (String(hostName || '방장').trim() || '방장').slice(0, 16),
    status,
    guestCount: Math.max(0, Number(guestCount) || 0),
    spectatorCount: Math.max(0, Number(spectatorCount) || 0),
    heartbeat
  };
}

export function parseIndexedRooms(idxData, now = Date.now(), staleAfterMs = ROOM_STALE_MS) {
  if (!idxData || typeof idxData !== 'object') return [];
  return Object.entries(idxData)
    .filter(([, meta]) => meta && meta.hostName && meta.status === 'lobby')
    .filter(([, meta]) => now - (meta.heartbeat || 0) < staleAfterMs)
    .map(([code, meta]) => ({
      code: String(code),
      hostName: meta.hostName || '방장',
      guestCount: Number(meta.guestCount) || 0,
      spectatorCount: Number(meta.spectatorCount) || 0,
      heartbeat: meta.heartbeat || 0
    }))
    .sort((a, b) => b.heartbeat - a.heartbeat);
}
