import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FirebaseSignaling } from './firebaseSignaling';

describe('FirebaseSignaling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('targets root /p2p_signaling path matching database.rules.json', () => {
    const sig = new FirebaseSignaling('snowball');
    expect(sig._getRoomUrl('1234')).toBe(
      'https://dochon-games-portal-bbdbc-default-rtdb.asia-southeast1.firebasedatabase.app/p2p_signaling/snowball/1234.json'
    );
    expect(sig._getRoomUrl('1234', 'guests/g1')).toBe(
      'https://dochon-games-portal-bbdbc-default-rtdb.asia-southeast1.firebasedatabase.app/p2p_signaling/snowball/1234/guests/g1.json'
    );
  });

  it('createRoom clamps host name to 16 chars and rejects active duplicate rooms', async () => {
    const now = Date.now();
    const activeRoomFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        hostName: '기존방장',
        status: 'lobby',
        heartbeat: now - 3000
      })
    });
    vi.stubGlobal('fetch', activeRoomFetch);

    const sig = new FirebaseSignaling('snowball');
    await expect(sig.createRoom('1234', { name: '새방장' })).rejects.toThrow('이미 다른 방장이');

    const createFetch = vi.fn(async (_url, opts) => {
      if (!opts || opts.method === 'GET') {
        return { ok: true, json: async () => null };
      }
      return { ok: true, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', createFetch);

    const code = await sig.createRoom('5678', { name: '아주아주긴방장이름입니다1234567890' });
    expect(code).toBe('5678');
    const putCall = createFetch.mock.calls.find(([, opts]) => opts && opts.method === 'PUT');
    expect(putCall).toBeTruthy();
    const sent = JSON.parse(putCall[1].body);
    expect(sent.host.name.length).toBeLessThanOrEqual(16);
    expect(sent.status).toBe('lobby');
    sig.cleanup();
  });

  it('listRooms and checkRoom read the room index only, never the signaling tree', async () => {
    const now = Date.now();
    const entry = { hostName: '방장인덱스', status: 'lobby', guestCount: 2, spectatorCount: 1, heartbeat: now - 1000 };
    const fetchMock = vi.fn(async (url) => ({
      ok: true,
      json: async () => (url.endsWith('/snowball.json') ? { '4444': entry } : entry)
    }));
    vi.stubGlobal('fetch', fetchMock);

    const sig = new FirebaseSignaling('snowball');
    expect(await sig.listRooms(now)).toEqual([
      { code: '4444', hostName: '방장인덱스', guestCount: 2, spectatorCount: 1, heartbeat: now - 1000 }
    ]);
    expect((await sig.checkRoom('4444')).host.name).toBe('방장인덱스');
    fetchMock.mock.calls.forEach(([url]) => expect(url).toContain('/p2p_room_index/'));
  });

  it('reopens the live stream with a fresh token when the old one expires', async () => {
    const urls = [];
    let latest;
    class FakeEventSource {
      constructor(url) {
        urls.push(url);
        this.listeners = {};
        latest = this;
      }
      addEventListener(type, fn) {
        this.listeners[type] = fn;
      }
      close() {}
    }
    vi.stubGlobal('EventSource', FakeEventSource);
    let n = 0;
    const sig = new FirebaseSignaling('snowball', { auth: async () => ({ uid: 'u', idToken: `tok${(n += 1)}` }) });
    sig.listenForGuests('1234', () => {});
    await vi.advanceTimersByTimeAsync(0);
    latest.listeners.auth_revoked();
    await vi.advanceTimersByTimeAsync(0);
    expect(urls.map((u) => new URL(u).searchParams.get('auth'))).toEqual(['tok1', 'tok2']);
    sig.cleanup();
  });

  it('does not open a stream that was cancelled while signing in', async () => {
    const EventSourceSpy = vi.fn();
    vi.stubGlobal('EventSource', EventSourceSpy);
    const sig = new FirebaseSignaling('snowball');
    sig.listenForGuests('1234', () => {});
    sig.cleanup();
    await vi.advanceTimersByTimeAsync(0);
    expect(EventSourceSpy).not.toHaveBeenCalled();
  });

  it('pauses fallback polling once SSE stream opens and resumes on error', async () => {
    const createdEs = [];
    class FakeEventSource {
      constructor(url) {
        this.url = url;
        this.listeners = {};
        createdEs.push(this);
      }
      addEventListener(type, fn) {
        this.listeners[type] = fn;
      }
      close() {}
    }
    vi.stubGlobal('EventSource', FakeEventSource);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);

    const sig = new FirebaseSignaling('snowball');
    sig.listenRelayBroadcast('1234', () => {});
    expect(sig.pollTimers.has('relay_bcast_1234')).toBe(true);

    // Simulate SSE open -> polling stops
    await vi.advanceTimersByTimeAsync(0);
    createdEs[0].onopen();
    expect(sig.pollTimers.has('relay_bcast_1234')).toBe(false);

    // Simulate SSE error -> fallback polling resumes
    createdEs[0].onerror();
    expect(sig.pollTimers.has('relay_bcast_1234')).toBe(true);

    sig.cleanup();
  });

  it('stops asking once access to a closed room is lost', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => null })
      .mockResolvedValue({ ok: false, status: 401 });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('EventSource', undefined);
    const sig = new FirebaseSignaling('snowball', { auth: async () => ({ uid: 'u', idToken: 't' }) });
    sig.listenForGuestCandidates('1234', 'g_1', () => {});
    await vi.advanceTimersByTimeAsync(12000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    sig.cleanup();
  });

  it('updateRoomCounts patches guestCount and spectatorCount in p2p_room_index', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);

    const sig = new FirebaseSignaling('snowball');
    await sig.updateRoomCounts('2468', { guestCount: 3, spectatorCount: 1 });

    const patchCall = fetchMock.mock.calls.find(
      ([url, opts]) => url.includes('/p2p_room_index/snowball/2468.json') && opts?.method === 'PATCH'
    );
    expect(patchCall).toBeTruthy();
    const payload = JSON.parse(patchCall[1].body);
    expect(payload.guestCount).toBe(3);
    expect(payload.spectatorCount).toBe(1);
    expect(typeof payload.heartbeat).toBe('number');
    sig.cleanup();
  });

  it('claimHostRole patches signaling and room index and starts host heartbeat', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);

    const sig = new FirebaseSignaling('snowball');
    const ok = await sig.claimHostRole('7788', { id: 'g1', name: '승계방장', team: 'blue' });
    expect(ok).toBe(true);

    const sigPatch = fetchMock.mock.calls.find(
      ([url, opts]) => url.includes('/p2p_signaling/snowball/7788.json') && opts?.method === 'PATCH'
    );
    const idxPatch = fetchMock.mock.calls.find(
      ([url, opts]) => url.includes('/p2p_room_index/snowball/7788.json') && opts?.method === 'PATCH'
    );
    expect(sigPatch).toBeTruthy();
    expect(idxPatch).toBeTruthy();

    const sigBody = JSON.parse(sigPatch[1].body);
    expect(sigBody.host.id).toBe('g1');
    expect(sigBody.host.name).toBe('승계방장');
    expect(sig.heartbeatTimer).not.toBeNull();
    sig.cleanup();
  });
});
