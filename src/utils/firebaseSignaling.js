// Dochon Games Portal - Dedicated Firebase RTDB WebRTC Signaling Engine
// Zero external PeerJS cloud dependencies - 100% Native W3C WebRTC & Browser EventSource
// Base Path: /p2p_signaling/${gameId}/${roomCode}
//
// Access (database.rules.json): SDP/ICE data can contain IP addresses, so a room is
// readable by its host only (host.uid), and each guest reads just the entry it
// registered under owners/${guestId}. Everything other players need before joining
// comes from the lightweight p2p_room_index.

import { buildRoomIndexPayload, parseIndexedRooms } from './signalingRoomIndex';
import { getAnonymousAuth } from './firebaseAuth';

const DB_BASE_URL = 'https://dochon-games-portal-bbdbc-default-rtdb.asia-southeast1.firebasedatabase.app/p2p_signaling';
const ROOM_INDEX_BASE_URL = 'https://dochon-games-portal-bbdbc-default-rtdb.asia-southeast1.firebasedatabase.app/p2p_room_index';
const STALE_ROOM_PRUNE_MS = 120000; // 2 minutes inactivity threshold for opportunistic cleanup

export class FirebaseSignaling {
  constructor(gameId = 'ghoulduel', { auth = getAnonymousAuth } = {}) {
    this.gameId = gameId;
    this._auth = auth;
    this._session = null;            // last known { uid, idToken }, for synchronous pagehide use
    this._registrations = new Map(); // path -> Promise of an owners/members write
    this._pendingJoins = new Map();  // `${roomCode}/${guestId}` -> Promise of the join request
    this._subscriptions = new Map(); // key -> marker of the current subscription
    this.heartbeatTimer = null;
    this.watchdogTimer = null;
    this.eventSources = new Map(); // key -> EventSource
    this.pollTimers = new Map();   // key -> interval
    this._pageHideHandler = null;
    this._activeHostRoom = '';
  }

  _getRoomUrl(roomCode, subPath = '') {
    const cleanCode = String(roomCode || '').trim();
    const path = subPath ? `/${subPath}` : '';
    return `${DB_BASE_URL}/${this.gameId}/${cleanCode}${path}.json`;
  }

  _getRoomIndexUrl(roomCode) {
    const cleanCode = String(roomCode || '').trim();
    return `${ROOM_INDEX_BASE_URL}/${this.gameId}/${cleanCode}.json`;
  }

  _signUrl(url, session = this._session) {
    if (!session?.idToken) return url;
    return `${url}${url.includes('?') ? '&' : '?'}auth=${encodeURIComponent(session.idToken)}`;
  }

  async _withAuth(url) {
    this._session = await this._auth();
    return this._signUrl(url);
  }

  async _request(url, options) {
    return fetch(await this._withAuth(url), options);
  }

  /** Write a small ownership marker once per room; retried on the next call if it fails. */
  _register(roomCode, subPath, value) {
    const url = this._getRoomUrl(roomCode, subPath);
    if (!this._registrations.has(url)) {
      const request = this._request(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(value)
      })
        .then((res) => res.ok)
        .catch(() => false)
        .then((ok) => {
          if (!ok) this._registrations.delete(url);
          return ok;
        });
      this._registrations.set(url, request);
    }
    return this._registrations.get(url);
  }

  /** Marks this device as a participant, which allows reading host broadcasts. */
  async _registerMember(roomCode) {
    const session = await this._auth();
    if (session) await this._register(roomCode, `members/${session.uid}`, true);
  }

  /** Claims guestId for this device, which gives access to that guest's own entries only. */
  async _registerGuest(roomCode, guestId) {
    const session = await this._auth();
    if (session) await this._register(roomCode, `owners/${guestId}`, session.uid);
  }

  async _syncRoomIndex(roomCode, payload) {
    try {
      const res = await this._request(this._getRoomIndexUrl(roomCode), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async _readRoomIndex(roomCode) {
    const res = await this._request(this._getRoomIndexUrl(roomCode));
    if (!res.ok) throw new Error(`시그널링 서버 연결 실패 (HTTP ${res.status})`);
    return res.json();
  }

  async _patchRoomIndex(roomCode, patch) {
    try {
      await this._request(this._getRoomIndexUrl(roomCode), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
    } catch {
      // Lightweight index patch is best-effort
    }
  }

  async _deleteRoomIndex(roomCode) {
    try {
      await this._request(this._getRoomIndexUrl(roomCode), { method: 'DELETE' });
    } catch {
      // Ignore cleanup error
    }
  }

  /**
   * Sync live guest / spectator counts to the lightweight room index
   * so the open-room browser displays accurate headcount without scanning SDP payloads.
   */
  async updateRoomCounts(roomCode, { guestCount = 0, spectatorCount = 0 } = {}) {
    const cleanCode = String(roomCode || '').trim();
    if (!cleanCode) return;
    await this._patchRoomIndex(cleanCode, {
      guestCount: Math.max(0, Number(guestCount) || 0),
      spectatorCount: Math.max(0, Number(spectatorCount) || 0),
      heartbeat: Date.now()
    });
  }

  _clearSubscription(key) {
    this._subscriptions.delete(key);
    if (this.eventSources.has(key)) {
      try { this.eventSources.get(key).close(); } catch { /* ignore */ }
      this.eventSources.delete(key);
    }
    if (this.pollTimers.has(key)) {
      clearInterval(this.pollTimers.get(key));
      this.pollTimers.delete(key);
    }
  }

  /**
   * Adaptive SSE + Fallback Polling:
   * - Starts fallback polling until SSE connects (onopen).
   * - Once SSE stream is open, pauses polling to cut RTDB read traffic by >80%.
   * - Automatically resumes fallback polling if SSE errors or closes.
   * - Waits for `ready` (ownership registration) and reopens SSE when its token expires.
   */
  _subscribeSseWithAdaptivePoll({ key, sseUrl, pollMs, onSseEvent, onPollData, shouldStopPoll, ready }) {
    this._clearSubscription(key);
    const subscription = {};
    this._subscriptions.set(key, subscription);
    const isCurrent = () => this._subscriptions.get(key) === subscription;
    let isReady = !ready;
    let hadAccess = false;

    const startPolling = () => {
      if (this.pollTimers.has(key)) return;
      const timer = setInterval(async () => {
        if (shouldStopPoll && shouldStopPoll()) {
          this._clearSubscription(key);
          return;
        }
        if (!isReady) return;
        try {
          const res = await this._request(sseUrl);
          if (res.ok) {
            hadAccess = true;
            const data = await res.json();
            if (isCurrent()) onPollData(data);
          } else if (res.status === 401 && hadAccess && this._session && isCurrent()) {
            this._clearSubscription(key); // The room was closed, so there is nothing left to hear
          }
        } catch {
          // Tolerate transient network errors
        }
      }, pollMs);
      this.pollTimers.set(key, timer);
    };

    const stopPolling = () => {
      if (this.pollTimers.has(key)) {
        clearInterval(this.pollTimers.get(key));
        this.pollTimers.delete(key);
      }
    };

    // Start polling right away until SSE confirms open
    startPolling();

    const openStream = async () => {
      if (typeof EventSource === 'undefined') return;
      const signedUrl = await this._withAuth(sseUrl);
      if (!isCurrent()) return;
      try {
        const es = new EventSource(signedUrl);
        es.onopen = () => {
          hadAccess = true;
          stopPolling();
        };
        es.onerror = () => {
          if (isCurrent()) startPolling();
        };
        const forward = (type) => (e) => {
          try {
            const parsed = JSON.parse(e.data);
            if (parsed) onSseEvent(type, parsed);
          } catch {
            // Ignore malformed SSE payload
          }
        };
        es.addEventListener('put', forward('put'));
        es.addEventListener('patch', forward('patch'));
        es.addEventListener('auth_revoked', () => {
          es.close();
          if (!isCurrent()) return;
          startPolling();
          openStream();
        });
        this.eventSources.set(key, es);
      } catch {
        // Keep polling active if EventSource construction fails
      }
    };

    Promise.resolve(ready).then(() => {
      isReady = true;
      if (isCurrent()) return openStream();
    });
  }

  _registerPageHideCleanup(roomCode) {
    this._unregisterPageHideCleanup();
    if (typeof window === 'undefined') return;
    const cleanCode = String(roomCode || '').trim();
    this._activeHostRoom = cleanCode;
    const url = this._getRoomUrl(cleanCode);
    const indexUrl = this._getRoomIndexUrl(cleanCode);
    this._pageHideHandler = () => {
      try {
        fetch(this._signUrl(url), { method: 'DELETE', keepalive: true }).catch(() => {});
        fetch(this._signUrl(indexUrl), { method: 'DELETE', keepalive: true }).catch(() => {});
      } catch {
        // Ignore unload errors
      }
    };
    window.addEventListener('pagehide', this._pageHideHandler);
  }

  _unregisterPageHideCleanup() {
    if (typeof window !== 'undefined' && this._pageHideHandler) {
      window.removeEventListener('pagehide', this._pageHideHandler);
    }
    this._pageHideHandler = null;
    this._activeHostRoom = '';
  }

  async _pruneExpiredRooms(excludeRoomCode = '') {
    try {
      const res = await this._request(`${ROOM_INDEX_BASE_URL}/${this.gameId}.json`);
      if (!res.ok) return;
      const rooms = await res.json();
      if (!rooms || typeof rooms !== 'object') return;
      const now = Date.now();
      const staleCodes = Object.entries(rooms)
        .filter(([code, meta]) => code !== excludeRoomCode && now - (meta?.heartbeat || 0) > STALE_ROOM_PRUNE_MS)
        .map(([code]) => code)
        .slice(0, 5);

      await Promise.all(staleCodes.map(async (code) => {
        // The rules allow removing the index entry only after its room is gone.
        const removed = await this._request(this._getRoomUrl(code), { method: 'DELETE' });
        if (removed.ok) await this._deleteRoomIndex(code);
      }));
    } catch {
      // Opportunistic cleanup; never block room creation
    }
  }

  // --- Host: Create a Room in Firebase RTDB ---
  async createRoom(roomCode, hostData = {}) {
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode);

    const inUseError = () => new Error(`방 번호 [${cleanCode}]는 이미 다른 방장이 사용 중입니다. 다른 번호를 입력해 주세요.`);

    // 1. Check if an active room already exists with recent heartbeat (< 20s)
    const listed = await this._readRoomIndex(cleanCode).catch(() => null);
    if (listed?.status === 'lobby' && Date.now() - (listed.heartbeat || 0) < 20000) {
      throw inUseError();
    }

    // 2. Write initial room state (clamp host name to 1..16 chars per database.rules.json)
    const session = await this._auth();
    const now = Date.now();
    const safeHostName = (String(hostData.name || '방장').trim() || '방장').slice(0, 16);
    const initialPayload = {
      host: {
        id: 'host',
        name: safeHostName,
        team: hostData.team || 'green',
        createdAt: now,
        ...(session && { uid: session.uid })
      },
      status: 'lobby',
      heartbeat: now,
      guests: {}
    };

    const res = await this._request(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(initialPayload)
    });

    if (!res.ok) {
      // Signed in but refused: the rules protect a live room that the list did not show.
      const reason = session ? await res.json().catch(() => null) : null;
      if (/permission denied/i.test(reason?.error || '')) throw inUseError();
      throw new Error(`방 생성 실패 (HTTP ${res.status}). 네트워크 상태를 확인해 주세요.`);
    }

    // 3. Publish the room index (guests find the room through it) + heartbeat + pagehide cleanup
    const listedOk = await this._syncRoomIndex(cleanCode, buildRoomIndexPayload({
      hostName: safeHostName,
      status: 'lobby',
      guestCount: 0,
      spectatorCount: 0,
      heartbeat: now
    }));
    if (!listedOk) {
      await this._request(url, { method: 'DELETE' }).catch(() => {});
      throw new Error('방 생성 실패 (방 목록 등록 오류). 네트워크 상태를 확인해 주세요.');
    }
    this.startHeartbeat(cleanCode);
    this._registerPageHideCleanup(cleanCode);
    this._pruneExpiredRooms(cleanCode);

    return cleanCode;
  }

  /**
   * Host Migration: promotes a surviving guest to room host after the original host disconnects.
   * Updates both /p2p_signaling and /p2p_room_index and resumes host heartbeat.
   */
  async claimHostRole(roomCode, { id = 'host', name = '방장', team = 'green' } = {}) {
    const cleanCode = String(roomCode || '').trim();
    if (!cleanCode) return false;
    const now = Date.now();
    const safeHostName = (String(name || '방장').trim() || '방장').slice(0, 16);
    const url = this._getRoomUrl(cleanCode);
    const session = await this._auth();

    const res = await this._request(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        host: {
          id: String(id || 'host'),
          name: safeHostName,
          team,
          migratedAt: now,
          createdAt: now,
          ...(session && { uid: session.uid })
        },
        heartbeat: now,
        guests: null
      })
    });
    if (!res.ok) return false;

    this.stopHostWatchdog();
    await this._patchRoomIndex(cleanCode, {
      hostName: safeHostName,
      heartbeat: now
    });
    this.startHeartbeat(cleanCode);
    this._registerPageHideCleanup(cleanCode);
    return true;
  }

  // --- Host: Heartbeat Keep-Alive ---
  startHeartbeat(roomCode) {
    this.stopHeartbeat();
    const cleanCode = String(roomCode || '').trim();
    const heartbeatUrl = this._getRoomUrl(cleanCode);

    this.heartbeatTimer = setInterval(async () => {
      const ts = Date.now();
      try {
        await this._request(heartbeatUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ heartbeat: ts })
        });
        this._patchRoomIndex(cleanCode, { heartbeat: ts });
      } catch {
        // Silently tolerate temporary network blips
      }
    }, 8000);
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  // --- Guest: Host heartbeat watchdog ---
  startHostWatchdog(roomCode, onHostLost, staleAfterMs = 35000, intervalMs = 10000) {
    this.stopHostWatchdog();
    if (typeof onHostLost !== 'function') return;
    const cleanCode = String(roomCode || '').trim();

    this.watchdogTimer = setInterval(async () => {
      try {
        const room = await this._readRoomIndex(cleanCode);
        if (!room) {
          this.stopHostWatchdog();
          onHostLost();
          return;
        }
        const now = Date.now();
        const lastActive = room.heartbeat || 0;
        if (now - lastActive > staleAfterMs) {
          this.stopHostWatchdog();
          onHostLost();
        }
      } catch {
        // Tolerate transient network blips; the next tick retries.
      }
    }, intervalMs);
  }

  stopHostWatchdog() {
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  async listRooms(now = Date.now()) {
    try {
      const res = await this._request(`${ROOM_INDEX_BASE_URL}/${this.gameId}.json`);
      return res.ok ? parseIndexedRooms(await res.json(), now) : [];
    } catch {
      return [];
    }
  }

  // --- Guest: Check Room Availability ---
  async checkRoom(roomCode) {
    const cleanCode = String(roomCode || '').trim();
    const room = await this._readRoomIndex(cleanCode);
    if (!room) {
      throw new Error(`방 번호 [${cleanCode}]을 찾을 수 없습니다. 방장이 방을 열었는지 확인해 주세요.`);
    }

    const now = Date.now();
    const lastActive = room.heartbeat || 0;
    if (now - lastActive > 35000) {
      throw new Error(`방 번호 [${cleanCode}]의 방장 연결이 끊어졌습니다. 방장에게 다시 방을 열어달라고 요청해 주세요.`);
    }

    if (room.status !== 'lobby') {
      throw new Error(`방 번호 [${cleanCode}]는 이미 게임이 진행 중입니다.`);
    }

    return { host: { name: room.hostName || '방장' }, status: room.status, heartbeat: room.heartbeat };
  }

  // --- Host: Listen for Incoming Guests ---
  listenForGuests(roomCode, onGuestJoin) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/guests.json`;
    const knownGuests = new Set();

    const handleGuestsData = (guestsObj) => {
      if (!guestsObj || typeof guestsObj !== 'object') return;
      Object.keys(guestsObj).forEach((guestId) => {
        const guestData = guestsObj[guestId];
        if (guestData && guestData.offer && !knownGuests.has(guestId)) {
          knownGuests.add(guestId);
          onGuestJoin(guestId, guestData);
        }
      });
    };

    this._subscribeSseWithAdaptivePoll({
      key: `guests_${cleanCode}`,
      sseUrl,
      pollMs: 1500,
      onSseEvent: (type, parsed) => {
        if (!parsed.data) return;
        if (type === 'put') {
          if (parsed.path === '/') {
            handleGuestsData(parsed.data);
          } else {
            const key = parsed.path.replace(/^\//, '').split('/')[0];
            if (key && parsed.data.offer) {
              handleGuestsData({ [key]: parsed.data });
            }
          }
        } else if (type === 'patch') {
          handleGuestsData(parsed.data);
        }
      },
      onPollData: handleGuestsData
    });
  }

  // --- Host: Send SDP Answer to Guest ---
  async sendAnswer(roomCode, guestId, answer) {
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode, `guests/${guestId}/answer`);

    await this._request(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: answer.type,
        sdp: answer.sdp
      })
    });
  }

  // --- Host: Push Host ICE Candidate for Guest ---
  async sendHostCandidate(roomCode, guestId, candidate) {
    if (!candidate) return;
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode, `guests/${guestId}/hostCandidates`);

    try {
      await this._request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex
        })
      });
    } catch {
      // Ignore candidate send failure
    }
  }

  // --- Host: Listen for Guest ICE Candidates ---
  listenForGuestCandidates(roomCode, guestId, onCandidate) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/guests/${guestId}/guestCandidates.json`;
    const seenCandidates = new Set();

    const handleCandidates = (data) => {
      if (!data || typeof data !== 'object') return;
      Object.keys(data).forEach((key) => {
        if (!seenCandidates.has(key)) {
          seenCandidates.add(key);
          const c = data[key];
          if (c && c.candidate) {
            onCandidate(c);
          }
        }
      });
    };

    this._subscribeSseWithAdaptivePoll({
      key: `gcand_${guestId}`,
      sseUrl,
      pollMs: 1200,
      onSseEvent: (_type, parsed) => {
        if (parsed.data) {
          if (parsed.path === '/') handleCandidates(parsed.data);
          else {
            const key = parsed.path.replace(/^\//, '').split('/')[0];
            if (key) handleCandidates({ [key]: parsed.data });
          }
        }
      },
      onPollData: handleCandidates
    });
  }

  // --- Guest: Join Room with SDP Offer ---
  joinRoomWithOffer(roomCode, guestId, guestInfo, offer) {
    const cleanCode = String(roomCode || '').trim();
    const request = this._sendJoinRequest(cleanCode, guestId, guestInfo, offer);
    this._pendingJoins.set(`${cleanCode}/${guestId}`, request);
    return request;
  }

  async _sendJoinRequest(cleanCode, guestId, guestInfo, offer) {
    await Promise.all([this._registerGuest(cleanCode, guestId), this._registerMember(cleanCode)]);
    const url = this._getRoomUrl(cleanCode, `guests/${guestId}`);

    const safeGuestName = (String(guestInfo.name || '도촌 학생').trim() || '도촌 학생').slice(0, 16);
    const payload = {
      id: guestId,
      name: safeGuestName,
      team: guestInfo.team || 'purple',
      spectator: Boolean(guestInfo.spectator),
      offer: {
        type: offer.type,
        sdp: offer.sdp
      },
      createdAt: Date.now()
    };

    const res = await this._request(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(`입장 요청 전송 실패 (HTTP ${res.status})`);
    }
  }

  // --- Guest: Listen for SDP Answer from Host ---
  listenForAnswer(roomCode, guestId, onAnswer) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/guests/${guestId}/answer.json`;
    let answered = false;

    const handleAnswer = (data) => {
      if (answered || !data) return;
      if (data.type === 'answer' && data.sdp) {
        answered = true;
        this._clearSubscription(`ans_${guestId}`);
        onAnswer(data);
      }
    };

    this._subscribeSseWithAdaptivePoll({
      key: `ans_${guestId}`,
      sseUrl,
      pollMs: 800,
      shouldStopPoll: () => answered,
      onSseEvent: (_type, parsed) => {
        if (parsed.data) handleAnswer(parsed.data);
      },
      onPollData: handleAnswer
    });
  }

  // --- Guest: Push Guest ICE Candidate for Host ---
  async sendGuestCandidate(roomCode, guestId, candidate) {
    if (!candidate) return;
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode, `guests/${guestId}/guestCandidates`);

    try {
      // Candidates fire before the join request lands; sent earlier they would be refused or overwritten.
      await this._pendingJoins.get(`${cleanCode}/${guestId}`);
      await this._request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex
        })
      });
    } catch {
      // Ignore candidate send failure
    }
  }

  // --- Guest: Listen for Host ICE Candidates ---
  listenForHostCandidates(roomCode, guestId, onCandidate) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/guests/${guestId}/hostCandidates.json`;
    const seenCandidates = new Set();

    const handleCandidates = (data) => {
      if (!data || typeof data !== 'object') return;
      Object.keys(data).forEach((key) => {
        if (!seenCandidates.has(key)) {
          seenCandidates.add(key);
          const c = data[key];
          if (c && c.candidate) {
            onCandidate(c);
          }
        }
      });
    };

    this._subscribeSseWithAdaptivePoll({
      key: `hcand_${guestId}`,
      sseUrl,
      pollMs: 1200,
      onSseEvent: (_type, parsed) => {
        if (parsed.data) {
          if (parsed.path === '/') handleCandidates(parsed.data);
          else {
            const key = parsed.path.replace(/^\//, '').split('/')[0];
            if (key) handleCandidates({ [key]: parsed.data });
          }
        }
      },
      onPollData: handleCandidates
    });
  }

  // --- Cleanup Signaling Data for Guest ---
  async cleanupGuestSignaling(roomCode, guestId) {
    const cleanCode = String(roomCode || '').trim();
    const esKeys = [`ans_${guestId}`, `gcand_${guestId}`, `hcand_${guestId}`];
    esKeys.forEach((k) => this._clearSubscription(k));

    const url = this._getRoomUrl(cleanCode, `guests/${guestId}`);
    try {
      await this._request(url, { method: 'DELETE' });
    } catch {
      // Ignore cleanup error
    }
  }

  // ==========================================
  // --- REAL-TIME RELAY FALLBACK SUBSYSTEM ---
  // ==========================================

  async sendRelayGuestMessage(roomCode, guestId, msg) {
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode, `relays/${guestId}/guest_msg`);
    try {
      await this._registerGuest(cleanCode, guestId);
      await this._request(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...msg, _ts: Date.now() })
      });
      // Relay mode has replaced P2P, so the unused offer (with network addresses) can go.
      if (msg?.type === 'JOIN_LOBBY') await this.cleanupGuestSignaling(cleanCode, guestId);
    } catch {
      // Ignore transient relay error
    }
  }

  async sendRelayHostMessage(roomCode, guestId, msg) {
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode, `relays/${guestId}/host_msg`);
    try {
      await this._request(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...msg, _ts: Date.now() })
      });
    } catch {
      // Ignore transient relay error
    }
  }

  listenRelayHostMessages(roomCode, guestId, onMessage) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/relays/${guestId}/host_msg.json`;
    let lastTs = 0;

    const handleMsg = (data) => {
      if (!data || typeof data !== 'object') return;
      if (data._ts && data._ts !== lastTs) {
        lastTs = data._ts;
        onMessage(data);
      }
    };

    this._subscribeSseWithAdaptivePoll({
      key: `relay_host_${guestId}`,
      sseUrl,
      ready: this._registerGuest(cleanCode, guestId),
      pollMs: 250,
      onSseEvent: (_type, parsed) => {
        if (parsed.data) handleMsg(parsed.data);
      },
      onPollData: handleMsg
    });
  }

  listenRelayGuestMessages(roomCode, guestId, onMessage) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/relays/${guestId}/guest_msg.json`;
    let lastTs = 0;

    const handleMsg = (data) => {
      if (!data || typeof data !== 'object') return;
      if (data._ts && data._ts !== lastTs) {
        lastTs = data._ts;
        onMessage(data);
      }
    };

    this._subscribeSseWithAdaptivePoll({
      key: `relay_guest_${guestId}`,
      sseUrl,
      pollMs: 250,
      onSseEvent: (_type, parsed) => {
        if (parsed.data) handleMsg(parsed.data);
      },
      onPollData: handleMsg
    });
  }

  listenAllRelays(roomCode, onGuestRelayJoin) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/relays.json`;
    const knownRelays = new Set();

    const checkRelays = (relaysObj) => {
      if (!relaysObj || typeof relaysObj !== 'object') return;
      Object.keys(relaysObj).forEach((guestId) => {
        const entry = relaysObj[guestId];
        if (!entry) return;
        const msg = entry.guest_msg || (entry.type ? entry : null);
        if (msg && msg.type === 'JOIN_LOBBY' && !knownRelays.has(guestId)) {
          knownRelays.add(guestId);
          onGuestRelayJoin(guestId, msg);
        }
      });
    };

    this._subscribeSseWithAdaptivePoll({
      key: `relays_${cleanCode}`,
      sseUrl,
      pollMs: 1000,
      onSseEvent: (_type, parsed) => {
        if (!parsed.data) return;
        if (parsed.path === '/') checkRelays(parsed.data);
        else {
          const gid = parsed.path.replace(/^\//, '').split('/')[0];
          if (gid) checkRelays({ [gid]: parsed.data });
        }
      },
      onPollData: checkRelays
    });
  }

  async broadcastRelay(roomCode, msg) {
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode, 'relays/broadcast');
    try {
      await this._request(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...msg, _ts: Date.now() })
      });
    } catch {
      // Ignore transient relay error
    }
  }

  listenRelayBroadcast(roomCode, onMessage) {
    const cleanCode = String(roomCode || '').trim();
    const sseUrl = `${DB_BASE_URL}/${this.gameId}/${cleanCode}/relays/broadcast.json`;
    let lastTs = 0;

    const handleMsg = (data) => {
      if (!data || typeof data !== 'object') return;
      if (data._ts && data._ts !== lastTs) {
        lastTs = data._ts;
        onMessage(data);
      }
    };

    this._subscribeSseWithAdaptivePoll({
      key: `relay_bcast_${cleanCode}`,
      sseUrl,
      ready: this._registerMember(cleanCode),
      pollMs: 150,
      onSseEvent: (_type, parsed) => {
        if (parsed.data) handleMsg(parsed.data);
      },
      onPollData: handleMsg
    });
  }

  async cleanupRelay(roomCode, guestId) {
    const cleanCode = String(roomCode || '').trim();
    [`relay_host_${guestId}`, `relay_guest_${guestId}`].forEach((k) => this._clearSubscription(k));

    const url = this._getRoomUrl(cleanCode, `relays/${guestId}`);
    try {
      await this._request(url, { method: 'DELETE' });
    } catch {
      // Ignore cleanup error
    }
  }

  async updateRoomStatus(roomCode, status = 'playing') {
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode);
    try {
      await this._request(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      this._patchRoomIndex(cleanCode, { status });
    } catch {
      // Ignore status update error
    }
  }

  async closeRoom(roomCode) {
    return this.cleanupRoom(roomCode);
  }

  cleanup() {
    this.stopHeartbeat();
    this.stopHostWatchdog();
    this._unregisterPageHideCleanup();
    this._subscriptions.clear();
    this._registrations.clear();
    this._pendingJoins.clear();
    this.eventSources.forEach((es) => {
      try { es.close(); } catch { /* ignore */ }
    });
    this.eventSources.clear();
    this.pollTimers.forEach((timer) => {
      clearInterval(timer);
    });
    this.pollTimers.clear();
  }

  async cleanupRoom(roomCode) {
    this.cleanup();
    const cleanCode = String(roomCode || '').trim();
    const url = this._getRoomUrl(cleanCode);
    try {
      await Promise.all([
        this._request(url, { method: 'DELETE' }),
        this._deleteRoomIndex(cleanCode)
      ]);
    } catch {
      // Ignore cleanup error
    }
  }
}
