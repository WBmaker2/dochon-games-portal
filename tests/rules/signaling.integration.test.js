// Drives the real FirebaseSignaling client against the real rules.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebaseSignaling } from '../../src/utils/firebaseSignaling';
import { PROD_DB, db, emulatorUrl, realFetch, resetDb, tokenFor } from './emulator';

const owner = db('owner');
const open = [];
function client(uid) {
  const sig = new FirebaseSignaling('snowball', {
    auth: async () => (uid ? { uid, idToken: tokenFor(uid) } : null)
  });
  open.push(sig);
  return sig;
}
const offer = { type: 'offer', sdp: 'offer-sdp' };

beforeEach(async () => {
  await resetDb();
  vi.stubGlobal('fetch', (url, opts) => {
    const target = String(url);
    return realFetch(target.startsWith(PROD_DB) ? emulatorUrl(target.slice(PROD_DB.length)) : target, opts);
  });
});
afterEach(async () => {
  open.splice(0).forEach((sig) => sig.cleanup());
  vi.unstubAllGlobals();
});

describe('FirebaseSignaling with the published rules', () => {
  it('completes a P2P handshake and removes the connection details', async () => {
    const host = client('host-uid');
    const guest = client('guest-uid');
    await host.createRoom('1234', { name: '방장' });
    expect((await guest.listRooms()).map((r) => r.code)).toEqual(['1234']);
    expect((await guest.checkRoom('1234')).host.name).toBe('방장');

    const joined = new Promise((resolve) => host.listenForGuests('1234', (id, data) => resolve({ id, data })));
    const joining = guest.joinRoomWithOffer('1234', 'g_1', { name: '친구' }, offer);
    // ICE candidates fire while the join request is still in flight.
    const candidateSent = guest.sendGuestCandidate('1234', 'g_1', { candidate: 'early', sdpMid: '0', sdpMLineIndex: 0 });
    await Promise.all([joining, candidateSent]);
    const { id, data } = await joined;
    expect(id).toBe('g_1');
    expect(data.offer.sdp).toBe('offer-sdp');

    const guestCandidate = new Promise((resolve) => host.listenForGuestCandidates('1234', 'g_1', resolve));
    expect((await guestCandidate).candidate).toBe('early');

    const answered = new Promise((resolve) => guest.listenForAnswer('1234', 'g_1', resolve));
    const hostCandidate = new Promise((resolve) => guest.listenForHostCandidates('1234', 'g_1', resolve));
    await host.sendAnswer('1234', 'g_1', { type: 'answer', sdp: 'answer-sdp' });
    await host.sendHostCandidate('1234', 'g_1', { candidate: 'hc', sdpMid: '0', sdpMLineIndex: 0 });
    expect((await answered).sdp).toBe('answer-sdp');
    expect((await hostCandidate).candidate).toBe('hc');

    await guest.cleanupGuestSignaling('1234', 'g_1');
    expect((await owner.get('p2p_signaling/snowball/1234/guests')).data).toBeNull();

    await host.closeRoom('1234');
    expect((await owner.get('p2p_signaling')).data).toBeNull();
    expect((await owner.get('p2p_room_index')).data).toBeNull();
  });

  it('falls back to relay in the order the games use, and drops the unused offer', async () => {
    const host = client('host-uid');
    const guest = client('guest-uid');
    await host.createRoom('1234', { name: '방장' });
    await guest.joinRoomWithOffer('1234', 'g_1', { name: '친구' }, offer);

    const relayJoin = new Promise((resolve) => host.listenAllRelays('1234', (id, msg) => resolve({ id, msg })));
    const broadcast = new Promise((resolve) => guest.listenRelayBroadcast('1234', resolve));
    const direct = new Promise((resolve) => guest.listenRelayHostMessages('1234', 'g_1', resolve));
    await guest.sendRelayGuestMessage('1234', 'g_1', { type: 'JOIN_LOBBY', name: '친구' });
    expect((await relayJoin).msg.name).toBe('친구');
    expect((await owner.get('p2p_signaling/snowball/1234/guests')).data).toBeNull();

    const input = new Promise((resolve) => host.listenRelayGuestMessages('1234', 'g_1', (m) => m.type === 'CLIENT_INPUT' && resolve(m)));
    await host.sendRelayHostMessage('1234', 'g_1', { type: 'JOIN_ACK', accepted: true });
    await host.broadcastRelay('1234', { type: 'LOBBY_STATE' });
    expect((await direct).type).toBe('JOIN_ACK');
    expect((await broadcast).type).toBe('LOBBY_STATE');
    await guest.sendRelayGuestMessage('1234', 'g_1', { type: 'CLIENT_INPUT', x: 1 });
    expect((await input).x).toBe(1);
  });

  it('relay works when WebRTC never started (no earlier join request)', async () => {
    const host = client('host-uid');
    const guest = client('guest-uid');
    await host.createRoom('1234', { name: '방장' });
    const relayJoin = new Promise((resolve) => host.listenAllRelays('1234', resolve));
    await guest.sendRelayGuestMessage('1234', 'g_7', { type: 'JOIN_LOBBY', name: '친구' });
    expect(await relayJoin).toBe('g_7');
  });

  it('reports a live room number as taken, even when the list entry is missing', async () => {
    await client('host-uid').createRoom('1234', { name: '방장' });
    await expect(client('other-uid').createRoom('1234', { name: '둘째' })).rejects.toThrow('이미 다른 방장이');
    await owner.remove('p2p_room_index');
    await expect(client('other-uid').createRoom('1234', { name: '둘째' })).rejects.toThrow('이미 다른 방장이');
  });

  it('opening a room clears abandoned rooms', async () => {
    const old = Date.now() - 200000;
    await owner.put('p2p_signaling/snowball/9999', {
      host: { name: '옛방', uid: 'gone' }, status: 'lobby', heartbeat: old, guests: { g: { offer } }
    });
    await owner.put('p2p_room_index/snowball/9999', { hostName: '옛방', status: 'lobby', heartbeat: old });
    await client('host-uid').createRoom('1234', { name: '방장' });
    await vi.waitFor(async () => {
      expect((await owner.get('p2p_signaling/snowball/9999')).data).toBeNull();
      expect((await owner.get('p2p_room_index/snowball/9999')).data).toBeNull();
    }, 5000);
  });
});
