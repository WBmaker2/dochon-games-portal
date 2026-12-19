import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  buildIceServers,
  getTurnDiagnostics,
  createReconnectScheduler,
  electNextHost,
  generateRoomCode,
  sanitizeRoomCode,
  buildRoomInviteUrl,
  readRoomInviteCode
} from './hybridNetworkBase';

describe('hybridNetworkBase', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('generates 4-digit numeric room codes', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^\d{4}$/);
    }
  });

  it('sanitizes room codes consistently', () => {
    expect(sanitizeRoomCode(' 12-34 ')).toBe('1234');
    expect(sanitizeRoomCode('42')).toBe('0042');
    expect(sanitizeRoomCode('')).toBe('0000');
  });

  it('builds and parses room invite URLs', () => {
    const url = buildRoomInviteUrl('ghoulduel', '7788', 'https://example.com/dochon-games-portal/');
    expect(url).toContain('game=ghoulduel');
    expect(url).toContain('room=7788');
    expect(readRoomInviteCode('?game=ghoulduel&room=7788')).toBe('7788');
    expect(readRoomInviteCode('?game=ghoulduel&room=bad')).toBe('');
  });

  it('buildIceServers prepends custom TURN server from env when configured', () => {
    const servers = buildIceServers({
      VITE_TURN_URL: 'turn:custom.example.com:443',
      VITE_TURN_USERNAME: 'u1',
      VITE_TURN_CREDENTIAL: 'p1'
    });
    expect(servers[0]).toEqual({
      urls: 'turn:custom.example.com:443',
      username: 'u1',
      credential: 'p1'
    });
  });

  it('getTurnDiagnostics reports public fallback vs configured TLS TURN server', () => {
    expect(getTurnDiagnostics({})).toEqual({
      configured: false,
      mode: 'public-fallback',
      hasCredentials: false,
      usesTls: false
    });
    expect(getTurnDiagnostics({
      VITE_TURN_URL: 'turns:turn.dochon.edu:443?transport=tcp',
      VITE_TURN_USERNAME: 'u1',
      VITE_TURN_CREDENTIAL: 'p1'
    })).toEqual({
      configured: true,
      mode: 'custom-turn',
      hasCredentials: true,
      usesTls: true
    });
  });

  it('createReconnectScheduler applies exponential backoff and triggers onExhausted', () => {
    vi.useFakeTimers();
    const scheduler = createReconnectScheduler({ maxAttempts: 3, baseDelayMs: 500, maxDelayMs: 1500 });
    const retries = [];
    const exhausted = vi.fn();

    expect(scheduler.schedule((attempt, delay) => retries.push({ attempt, delay }), exhausted)).toBe(true);
    vi.advanceTimersByTime(500);
    expect(retries).toEqual([{ attempt: 1, delay: 500 }]);

    expect(scheduler.schedule((attempt, delay) => retries.push({ attempt, delay }), exhausted)).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(retries).toEqual([
      { attempt: 1, delay: 500 },
      { attempt: 2, delay: 1000 }
    ]);

    expect(scheduler.schedule((attempt, delay) => retries.push({ attempt, delay }), exhausted)).toBe(true);
    vi.advanceTimersByTime(1500);
    expect(retries[2]).toEqual({ attempt: 3, delay: 1500 });

    expect(scheduler.schedule(() => {}, exhausted)).toBe(false);
    expect(exhausted).toHaveBeenCalledWith(3);

    scheduler.reset();
    expect(scheduler.getAttempts()).toBe(0);
  });

  it('electNextHost skips departed host and spectators and picks earliest joinedAt', () => {
    const winner = electNextHost([
      { id: 'host', name: '기존방장', isHost: true, joinedAt: 100 },
      { id: 'spec1', name: '관전자', spectator: true, joinedAt: 150 },
      { id: 'g2', name: '나중참가', joinedAt: 300 },
      { id: 'g1', name: '먼저참가', joinedAt: 200 }
    ], 'host');
    expect(winner?.id).toBe('g1');

    expect(electNextHost([
      { id: 'host', isHost: true, joinedAt: 100 },
      { id: 'spec1', spectator: true, joinedAt: 200 }
    ], 'host')).toBeNull();
  });
});
