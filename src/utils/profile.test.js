import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getProfileName,
  setProfileName,
  getLocalProfileSummary,
  computeAchievements
} from './profile';

function makeLocalStorageMock() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

describe('profile utils', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', makeLocalStorageMock());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getProfileName and setProfileName trim and clamp to 16 chars', () => {
    expect(setProfileName('  도촌초등학교최고게이머123456  ')).toBe('도촌초등학교최고게이머12345');
    expect(getProfileName()).toBe('도촌초등학교최고게이머12345');
    setProfileName('   ');
    expect(getProfileName()).toBe('');
  });

  it('getLocalProfileSummary aggregates >5 games, tracks totalGames, units, and achievements', () => {
    const games = ['pacman', 'dino', 'snake', 'solitaire', 'minesweeper', 'tetris'];
    games.forEach((g, idx) => {
      const myScore = g === 'dino' ? 800 : 500 + idx * 10;
      const list = idx === 0
        ? [{ name: '홍길동', score: 1500, date: '2026-12-03', timestamp: 100 + idx }]
        : [
            { name: '다른친구', score: 9999, date: '2026-12-02', timestamp: 50 },
            { name: '홍길동', score: myScore, date: '2026-12-03', timestamp: 100 + idx }
          ];
      localStorage.setItem(`dochon_leaderboard_${g}`, JSON.stringify(list));
    });

    const summary = getLocalProfileSummary('홍길동');
    expect(summary.totalGames).toBe(6);
    expect(summary.best).toHaveLength(5);
    expect(summary.firstPlaces).toBe(1);
    expect(summary.best[0]).toMatchObject({ gameId: 'pacman', rank: 1, unit: '점' });

    const dinoEntry = summary.best.find(b => b.gameId === 'dino');
    expect(dinoEntry.unit).toBe('m');

    expect(summary.achievements.map(a => a.id)).toEqual([
      'first_record',
      'explorer_3',
      'master_5',
      'first_crown'
    ]);
  });

  it('computeAchievements awards multi_crown for >= 3 first places', () => {
    const badges = computeAchievements({ totalGames: 3, firstPlaces: 3 });
    expect(badges.map(b => b.id)).toContain('multi_crown');
  });
});
