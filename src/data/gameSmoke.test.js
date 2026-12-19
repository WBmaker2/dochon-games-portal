import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { PLAYABLE_GAMES } from './gamesData';
import { GAME_COMPONENTS } from './gameRegistry';

const ROOT = process.cwd();

describe('35-game catalog & runtime safety smoke checks', () => {
  it('every playable game has required metadata and an existing thumbnail file', () => {
    expect(PLAYABLE_GAMES.length).toBeGreaterThanOrEqual(35);

    for (const game of PLAYABLE_GAMES) {
      expect(game.id).toBeTruthy();
      expect(game.title).toBeTruthy();
      expect(game.category).toBeTruthy();
      expect(GAME_COMPONENTS[game.id]).toBeTruthy();

      const thumbName = String(game.imageSrc || '').split('/').pop();
      const thumbPath = path.join(ROOT, 'public', 'thumbnails', thumbName);
      expect(fs.existsSync(thumbPath), `Missing thumbnail for ${game.id}: ${thumbPath}`).toBe(true);
    }
  });

  it('no game component dereferences nullable gameResult without guard inside useScoreSubmit', () => {
    const gamesDir = path.join(ROOT, 'src', 'components', 'games');
    const folders = fs.readdirSync(gamesDir);

    for (const folder of folders) {
      const folderPath = path.join(gamesDir, folder);
      if (!fs.statSync(folderPath).isDirectory()) continue;
      const files = fs.readdirSync(folderPath).filter(f => f.endsWith('Game.jsx'));
      for (const file of files) {
        const source = fs.readFileSync(path.join(folderPath, file), 'utf8');
        const unsafeMatch = source.match(/useScoreSubmit\(\{[^}]*score:\s*gameResult\.[a-zA-Z0-9_]+/);
        expect(unsafeMatch, `Unsafe unguarded gameResult access in ${folder}/${file}`).toBeNull();
      }
    }
  });

  it('database.rules.json is valid JSON with leaderboard/signaling indexes and room index rules', () => {
    const rulesRaw = fs.readFileSync(path.join(ROOT, 'database.rules.json'), 'utf8');
    const rules = JSON.parse(rulesRaw);

    expect(rules.rules.leaderboards.$game['.indexOn']).toEqual(expect.arrayContaining(['score', 'timestamp']));
    expect(rules.rules.p2p_signaling.$gameId['.indexOn']).toEqual(expect.arrayContaining(['status', 'heartbeat']));
    expect(rules.rules.p2p_room_index.$gameId['.indexOn']).toEqual(expect.arrayContaining(['status', 'heartbeat']));
    expect(rules.rules.admins['.write']).toBe(false);
    expect(rules.rules['.read']).toBeUndefined();
    expect(rules.rules.leaderboards['.read']).toBe(true);
    expect(rules.rules.p2p_signaling['.read']).toBe(true);
    expect(rules.rules.p2p_room_index['.read']).toBe(true);
  });

  it('public/changelog/archive.json exists and contains archived changelog entries', () => {
    const archivePath = path.join(ROOT, 'public', 'changelog', 'archive.json');
    expect(fs.existsSync(archivePath)).toBe(true);
    const archive = JSON.parse(fs.readFileSync(archivePath, 'utf8'));
    expect(Array.isArray(archive)).toBe(true);
    expect(archive.length).toBeGreaterThanOrEqual(100);
    expect(archive[0]).toHaveProperty('version');
    expect(archive[0]).toHaveProperty('date');
  });
});
