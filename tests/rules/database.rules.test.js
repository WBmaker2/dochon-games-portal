import { beforeEach, describe, expect, it } from 'vitest';
import { db, resetDb } from './emulator';

const ROOM = 'p2p_signaling/snowball/1234';
const INDEX = 'p2p_room_index/snowball/1234';
const host = db('host-uid');
const guest = db('guest-uid');
const other = db('other-uid');
const nobody = db(null);
const owner = db('owner');

const roomData = (uid = 'host-uid', heartbeat = Date.now()) => ({
  host: { id: 'host', name: '방장', uid, createdAt: heartbeat },
  status: 'lobby',
  heartbeat
});
const indexData = (heartbeat = Date.now()) => ({
  hostName: '방장', status: 'lobby', guestCount: 0, spectatorCount: 0, heartbeat
});
const offer = { id: 'g_1', name: '친구', offer: { type: 'offer', sdp: 'c=IN IP4 203.0.113.7' } };

async function openRoom() {
  expect((await host.put(ROOM, roomData())).ok).toBe(true);
  expect((await host.put(INDEX, indexData())).ok).toBe(true);
}
async function joinAs(user, uid, gid = 'g_1') {
  expect((await user.put(`${ROOM}/owners/${gid}`, uid)).ok).toBe(true);
  expect((await user.put(`${ROOM}/members/${uid}`, true)).ok).toBe(true);
}

beforeEach(resetDb);

describe('connection details (SDP / ICE)', () => {
  beforeEach(async () => {
    await openRoom();
    await joinAs(guest, 'guest-uid');
    expect((await guest.put(`${ROOM}/guests/g_1`, offer)).ok).toBe(true);
  });

  it.each([
    ['signed-out visitor', nobody],
    ['signed-in stranger', other]
  ])('%s cannot read any level of the signaling tree', async (_who, user) => {
    for (const path of ['p2p_signaling', 'p2p_signaling/snowball', ROOM, `${ROOM}/guests`, `${ROOM}/guests/g_1`, `${ROOM}/guests/g_1/offer`]) {
      expect((await user.get(path)).status, path).toBe(401);
    }
  });

  it('host reads the offer and answers; the guest reads the answer', async () => {
    expect((await host.get(`${ROOM}/guests`)).data.g_1.offer.sdp).toContain('203.0.113.7');
    expect((await host.put(`${ROOM}/guests/g_1/answer`, { type: 'answer', sdp: 'x' })).ok).toBe(true);
    expect((await host.post(`${ROOM}/guests/g_1/hostCandidates`, { candidate: 'c' })).ok).toBe(true);
    expect((await guest.get(`${ROOM}/guests/g_1/answer`)).data.type).toBe('answer');
    expect((await guest.get(`${ROOM}/guests/g_1/hostCandidates`)).ok).toBe(true);
    expect((await guest.post(`${ROOM}/guests/g_1/guestCandidates`, { candidate: 'c' })).ok).toBe(true);
  });

  it('another guest in the same room cannot read or change it', async () => {
    await joinAs(other, 'other-uid', 'g_2');
    expect((await other.get(`${ROOM}/guests/g_1`)).status).toBe(401);
    expect((await other.get(`${ROOM}/guests`)).status).toBe(401);
    expect((await other.put(`${ROOM}/guests/g_1`, offer)).status).toBe(401);
    expect((await other.remove(`${ROOM}/guests/g_1`)).status).toBe(401);
  });

  it('a guest id cannot be taken over', async () => {
    expect((await other.put(`${ROOM}/owners/g_1`, 'other-uid')).status).toBe(401);
    expect((await other.put(`${ROOM}/owners/g_9`, 'guest-uid')).status).toBe(401);
  });

  it('a late candidate cannot recreate a removed guest entry', async () => {
    expect((await guest.remove(`${ROOM}/guests/g_1`)).ok).toBe(true);
    expect((await guest.post(`${ROOM}/guests/g_1/guestCandidates`, { candidate: 'c' })).ok).toBe(false);
    expect((await host.put(`${ROOM}/guests/g_1/answer`, { type: 'answer', sdp: 'x' })).ok).toBe(false);
  });
});

describe('room ownership', () => {
  it('only a signed-in host can open a room, under their own uid', async () => {
    expect((await nobody.put(ROOM, roomData())).status).toBe(401);
    expect((await other.put(ROOM, roomData('host-uid'))).status).toBe(401);
    expect((await host.put(ROOM, roomData())).ok).toBe(true);
  });

  it('others cannot change, take over or delete a live room', async () => {
    await openRoom();
    await joinAs(guest, 'guest-uid');
    for (const user of [nobody, other, guest]) {
      expect((await user.patch(ROOM, { heartbeat: Date.now() })).status).toBe(401);
      expect((await user.put(ROOM, roomData('other-uid'))).status).toBe(401);
      expect((await user.remove(ROOM)).status).toBe(401);
      expect((await user.patch(INDEX, { status: 'ended' })).status).toBe(401);
      expect((await user.remove(INDEX)).status).toBe(401);
    }
  });

  it('the host can update and close the room, in either deletion order', async () => {
    await openRoom();
    expect((await host.patch(ROOM, { status: 'playing', heartbeat: Date.now() })).ok).toBe(true);
    expect((await host.patch(INDEX, { status: 'playing' })).ok).toBe(true);
    expect((await host.remove(ROOM)).ok).toBe(true);
    expect((await host.remove(INDEX)).ok).toBe(true);
  });

  it('a late heartbeat does not bring a closed room back', async () => {
    await openRoom();
    await host.remove(ROOM);
    await host.remove(INDEX);
    expect((await host.patch(ROOM, { heartbeat: Date.now() })).ok).toBe(false);
    expect((await host.patch(INDEX, { heartbeat: Date.now() })).ok).toBe(false);
  });

  it('an abandoned room can be cleaned up or replaced, but not read', async () => {
    const old = Date.now() - 121000;
    const stale = { ...roomData('gone-uid', old), guests: { g_1: offer } };
    await owner.put(ROOM, stale);
    await owner.put(INDEX, indexData(old));
    expect((await other.get(ROOM)).status).toBe(401);
    expect((await other.patch(ROOM, { host: { name: '새방장', uid: 'other-uid' } })).status).toBe(401);
    expect((await nobody.remove(ROOM)).status).toBe(401);
    expect((await other.remove(ROOM)).ok).toBe(true);
    expect((await other.remove(INDEX)).ok).toBe(true);

    await owner.put(ROOM, stale);
    expect((await other.put(ROOM, roomData('other-uid'))).ok).toBe(true);
    expect((await other.get(ROOM)).data.guests).toBeUndefined();
  });

  it('rooms left by the previous app version (no uid, no heartbeat) can be removed', async () => {
    await owner.put(ROOM, { host: { name: '방장' }, status: 'lobby' });
    expect((await other.get(ROOM)).status).toBe(401);
    expect((await other.remove(ROOM)).ok).toBe(true);
  });

  it('a member can continue a room whose host has been silent for 35 seconds', async () => {
    await owner.put(ROOM, { ...roomData('gone-uid', Date.now() - 40000), members: { 'guest-uid': true } });
    const claim = (uid) => ({ host: { name: '새방장', uid }, heartbeat: Date.now(), guests: null });
    expect((await other.patch(ROOM, claim('other-uid'))).status).toBe(401);
    expect((await guest.patch(ROOM, claim('guest-uid'))).ok).toBe(true);
  });

  it('nobody can join a room that does not exist', async () => {
    expect((await guest.put(`${ROOM}/owners/g_1`, 'guest-uid')).ok).toBe(false);
    expect((await guest.put(`${ROOM}/members/guest-uid`, true)).ok).toBe(false);
  });
});

describe('open room list', () => {
  it('is readable when signed in only, and holds no connection details', async () => {
    await openRoom();
    expect((await nobody.get('p2p_room_index/snowball')).status).toBe(401);
    expect((await guest.get('p2p_room_index/snowball')).data['1234'].hostName).toBe('방장');
    expect((await host.patch(INDEX, { offer: 'sdp' })).ok).toBe(false);
  });
});

describe('relay messages', () => {
  beforeEach(async () => {
    await openRoom();
    await joinAs(guest, 'guest-uid');
  });

  it('flow between the host and that guest only', async () => {
    expect((await guest.put(`${ROOM}/relays/g_1/guest_msg`, { type: 'JOIN_LOBBY' })).ok).toBe(true);
    expect((await host.get(`${ROOM}/relays`)).data.g_1.guest_msg.type).toBe('JOIN_LOBBY');
    expect((await host.put(`${ROOM}/relays/g_1/host_msg`, { type: 'JOIN_ACK' })).ok).toBe(true);
    expect((await guest.get(`${ROOM}/relays/g_1/host_msg`)).data.type).toBe('JOIN_ACK');
    expect((await other.get(`${ROOM}/relays/g_1`)).status).toBe(401);
    expect((await other.put(`${ROOM}/relays/g_1/guest_msg`, { type: 'X' })).status).toBe(401);
    expect((await guest.remove(`${ROOM}/relays/g_1`)).ok).toBe(true);
  });

  it('broadcast is written by the host and read by participants', async () => {
    expect((await host.put(`${ROOM}/relays/broadcast`, { type: 'LOBBY_STATE' })).ok).toBe(true);
    expect((await guest.get(`${ROOM}/relays/broadcast`)).data.type).toBe('LOBBY_STATE');
    expect((await guest.put(`${ROOM}/relays/broadcast`, { type: 'X' })).status).toBe(401);
    expect((await guest.put(`${ROOM}/owners/broadcast`, 'guest-uid')).ok).toBe(false);
    expect((await other.get(`${ROOM}/relays/broadcast`)).status).toBe(401);
  });
});

describe('leaderboards and admins', () => {
  const entry = { name: '도촌', score: 500, date: '2026-12-25', timestamp: 1 };

  it('can be read and added to with a school account only', async () => {
    expect((await nobody.post('leaderboards/pacman', entry)).status).toBe(401);
    const created = await guest.post('leaderboards/pacman', entry);
    expect(created.ok).toBe(true);
    const path = `leaderboards/pacman/${created.data.name}`;
    expect((await guest.get('leaderboards')).ok).toBe(true);
    expect((await nobody.get('leaderboards')).status).toBe(401);
    expect((await nobody.get('leaderboards/pacman')).status).toBe(401);
    expect((await nobody.patch(path, { score: 900 })).status).toBe(401);
    expect((await other.patch(path, { score: 900 })).ok).toBe(true);
    expect((await other.patch(path, { score: 200 })).status).toBe(401);
    expect((await other.remove(path)).status).toBe(401);
  });

  it('only admins can lower or delete a score', async () => {
    await owner.put('admins/teacher,a@dc,es,kr', true);
    await owner.put('leaderboards/pacman/e1', entry);
    const teacher = db('teacher-uid', { email: 'teacher.a@dc.es.kr' });
    expect((await teacher.get('leaderboards')).ok).toBe(true);
    expect((await teacher.patch('leaderboards/pacman/e1', { score: 200 })).ok).toBe(true);
    expect((await teacher.patch('leaderboards/pacman/e1', { name: '새이름' })).ok).toBe(true);
    const unverified = db('fake', { email: 'teacher.a@dc.es.kr', email_verified: false });
    for (const user of [guest, unverified]) {
      expect((await user.patch('leaderboards/pacman/e1', { score: 150 })).status).toBe(401);
      expect((await user.remove('leaderboards/pacman/e1')).status).toBe(401);
    }
    expect((await teacher.remove('leaderboards/pacman/e1')).ok).toBe(true);
  });

  it.each([
    ['a date that is not YYYY-MM-DD', { date: '<b>2026-12-25</b>' }],
    ['a date with extra text after it', { date: '2026-12-25 <b>' }],
    ['a date that is not text', { date: { a: 1 } }],
    ['a timestamp that is not a number', { timestamp: '<b>1</b>' }],
    ['a name with angle brackets', { name: '<b>도촌</b>' }],
    ['a field the game does not use', { memo: 'x' }],
    ['nested data under a known field', { score: { a: 500 } }]
  ])('a score with %s is refused', async (_what, change) => {
    expect((await guest.post('leaderboards/pacman', { ...entry, ...change })).status).toBe(401);
    await owner.put('leaderboards/pacman/e1', entry);
    expect((await guest.patch('leaderboards/pacman/e1', { score: 900, ...change })).status).toBe(401);
    const [field, value] = Object.entries(change)[0];
    expect((await guest.put(`leaderboards/pacman/e1/${field}`, value)).status).toBe(401);
  });

  it('a score saved earlier with extra fields can still be improved', async () => {
    await owner.put('leaderboards/pacman/e1', { ...entry, date: '2026. 8. 12.', memo: 'x' });
    const better = { score: 900, date: '2026-12-26', timestamp: 2 };
    expect((await guest.patch('leaderboards/pacman/e1', better)).ok).toBe(true);
  });

  it('the admin list is not visible to students', async () => {
    await owner.put('admins/teacher,a@dc,es,kr', true);
    expect((await guest.get('admins')).status).toBe(401);
    expect((await guest.get('admins/teacher,a@dc,es,kr')).status).toBe(401);
    expect((await guest.put('admins/guest-uid@dc,es,kr', true)).status).toBe(401);
    expect((await guest.get('admins/guest-uid@dc,es,kr')).data).toBeNull();
    expect((await db('teacher-uid', { email: 'teacher.a@dc.es.kr' }).get('admins/teacher,a@dc,es,kr')).data).toBe(true);
  });
});

describe('accounts outside the school', () => {
  const entry = { name: '도촌', score: 500, date: '2026-12-25', timestamp: 1 };

  it.each([
    ['anonymous sign-in', { email: undefined, email_verified: undefined }],
    ['another domain', { email: 'a@gmail.com' }],
    ['a lookalike domain prefix', { email: 'a@xdc.es.kr' }],
    ['a school subdomain', { email: 'a@sub.dc.es.kr' }],
    ['a longer domain', { email: 'a@dc.es.kr.example.com' }],
    ['a dot replaced by another letter', { email: 'a@dcxes.kr' }],
    ['two @ signs', { email: 'a@dc.es.kr@dc.es.kr' }],
    ['an unverified school address', { email_verified: false }]
  ])('%s cannot use any data', async (_who, claims) => {
    await owner.put('leaderboards/pacman/e1', entry);
    await openRoom();
    const user = db('outsider', claims);
    expect((await user.get('leaderboards')).status).toBe(401);
    expect((await user.get('leaderboards/pacman')).status).toBe(401);
    expect((await user.post('leaderboards/pacman', entry)).status).toBe(401);
    expect((await user.patch('leaderboards/pacman/e1', { score: 900 })).status).toBe(401);
    expect((await user.get('p2p_room_index/snowball')).status).toBe(401);
    expect((await user.put('p2p_signaling/snowball/5678', roomData('outsider'))).status).toBe(401);
    expect((await user.put(`${ROOM}/owners/g_1`, 'outsider')).status).toBe(401);
    expect((await user.put(`${ROOM}/members/outsider`, true)).status).toBe(401);
  });
});
