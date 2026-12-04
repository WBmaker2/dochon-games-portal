import { describe, it, expect } from 'vitest';
import {
  buildIceServers,
  generateRoomCode,
  sanitizeRoomCode,
  buildRoomInviteUrl,
  readRoomInviteCode
} from './hybridNetworkBase';

describe('hybridNetworkBase', () => {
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
});
