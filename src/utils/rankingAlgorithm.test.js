import { describe, it, expect } from 'vitest';
import { calculateGamePopularityScore, getRankedPlayableGames } from './rankingAlgorithm';
import { PLAYABLE_GAMES } from '../data/gamesData';

describe('rankingAlgorithm', () => {
  it('boosts score for leaderboard activity, favorites, and play counts', () => {
    const base = calculateGamePopularityScore({ gameId: 'pacman' });
    const active = calculateGamePopularityScore({
      gameId: 'pacman',
      leaderboardCount: 5,
      topScore: { score: 10000 },
      localPlayCount: 4,
      isFavorite: true
    });
    expect(active).toBeGreaterThan(base);
  });

  it('getRankedPlayableGames returns all games sorted descending with dynamic badges', () => {
    const ranked = getRankedPlayableGames(PLAYABLE_GAMES, {
      leaderboardCounts: { pacman: 50 },
      topScores: { pacman: { name: '챔피언', score: 12000 } },
      playCounts: { pacman: 10 },
      favorites: ['pacman']
    });
    expect(ranked).toHaveLength(PLAYABLE_GAMES.length);
    expect(ranked[0].id).toBe('pacman');
    expect(ranked[0].calculatedRank).toBe(1);
    expect(ranked[0].badgeText).toContain('1위');
  });
});
