import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  deduplicateLeaderboard,
  sanitizePlayerName,
  validatePlayerName,
  filterLeaderboardByPeriod,
  submitScoreToDB,
  getLocalHighScore,
  getPendingScores,
  flushPendingScores,
  deleteScoreFromDB,
  isLeaderboardAdmin,
  getLeaderboardFromDB,
  getAllLeaderboardsFromDB,
  invalidateLeaderboardCache
} from './leaderboardApi';
import { getPlayerAuth } from './schoolAuth';

vi.mock('./schoolAuth', () => ({ getPlayerAuth: vi.fn(async () => null) }));

function makeLocalStorageMock() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

describe('leaderboardApi', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', makeLocalStorageMock());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deduplicateLeaderboard keeps highest score per name and sorts descending', () => {
    const input = [
      { id: '1', name: ' 홍길동 ', score: 300, timestamp: 100 },
      { id: '2', name: '홍길동', score: 500, timestamp: 200 },
      { id: '3', name: '김도촌', score: 800, timestamp: 150 },
      { id: '4', name: '김도촌', score: 800, timestamp: 300 },
      { id: '5', name: '   ', score: 9999 }
    ];
    const res = deduplicateLeaderboard(input);
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({ id: '4', name: '김도촌', score: 800 });
    expect(res[1]).toMatchObject({ id: '2', name: '홍길동', score: 500 });
  });

  it('sanitizePlayerName and validatePlayerName protect PII and length', () => {
    const cleaned = sanitizePlayerName('  김도촌<script>  (5A)   이름길이제한테스트  ');
    expect(cleaned).toBe('김도촌script (5A) 이');
    expect(cleaned.length).toBe(16);
    expect(validatePlayerName('김도촌 (5A)').ok).toBe(true);
    expect(validatePlayerName('   ').ok).toBe(false);
    expect(validatePlayerName('010-1234-5678').ok).toBe(false);
    expect(validatePlayerName('01012345678').ok).toBe(false);
    expect(validatePlayerName('kid@example.com').ok).toBe(false);
  });

  it('submitScoreToDB blocks score <= 100 and invalid names', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    expect(await submitScoreToDB('pacman', '김도촌', 100)).toBe(false);
    expect(await submitScoreToDB('pacman', '김도촌', 50)).toBe(false);
    expect(await submitScoreToDB('pacman', '010-1111-2222', 900)).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('submitScoreToDB saves valid high score locally even if cloud fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const ok = await submitScoreToDB('tetris', '박민준', 1250);
    expect(ok).toBe(true);
    expect(getLocalHighScore('tetris', 0)).toBeGreaterThanOrEqual(1250);
  });

  it('filterLeaderboardByPeriod filters all, month, and week entries', () => {
    const now = new Date('2026-12-03T12:00:00Z').getTime();
    const list = [
      { id: '1', name: '오늘', score: 500, date: '2026-12-03', timestamp: now - 3600 * 1000 },
      { id: '2', name: '이번달', score: 400, date: '2026-12-01', timestamp: now - 2 * 86400000 },
      { id: '3', name: '지난달', score: 300, date: '2026-11-15', timestamp: now - 18 * 86400000 }
    ];

    expect(filterLeaderboardByPeriod(list, 'all', now)).toHaveLength(3);
    expect(filterLeaderboardByPeriod(list, 'month', now).map(i => i.id)).toEqual(['1', '2']);
    expect(filterLeaderboardByPeriod(list, 'week', now).map(i => i.id)).toEqual(['1', '2']);
  });

  it('queues offline scores and flushes them when back online', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await submitScoreToDB('pacman', '오프라인학생', 750);
    await submitScoreToDB('pacman', '오프라인학생', 920);

    const queued = getPendingScores();
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ gameKey: 'pacman', name: '오프라인학생', score: 920 });

    // Back online
    vi.stubGlobal('fetch', vi.fn(async (_url, opts) => {
      if (!opts || opts.method === 'GET') return { ok: true, json: async () => null };
      return { ok: true, json: async () => ({ name: 'new_key' }) };
    }));
    const res = await flushPendingScores();
    expect(res).toEqual({ synced: 1, remaining: 0 });
    expect(getPendingScores()).toHaveLength(0);
  });

  it('deleteScoreFromDB attaches ?auth token and returns false when cloud rejects', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    vi.stubGlobal('fetch', fetchSpy);

    getPlayerAuth.mockResolvedValueOnce({ uid: 'uid_1', email: 'teacher.a@dc.es.kr', idToken: 'id_token_abc' });
    const ok = await deleteScoreFromDB('pacman', '-Key123');
    expect(ok).toBe(false);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('-Key123.json?auth=id_token_abc'),
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('isLeaderboardAdmin looks up the signed-in account only', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, json: async () => true });
    vi.stubGlobal('fetch', fetchSpy);
    expect(await isLeaderboardAdmin()).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    getPlayerAuth.mockResolvedValue({ uid: 'uid_1', email: 'teacher.a@dc.es.kr', idToken: 'tok' });
    expect(await isLeaderboardAdmin()).toBe(true);
    expect(decodeURIComponent(fetchSpy.mock.calls[0][0])).toContain('/admins/teacher,a@dc,es,kr.json?auth=tok');
    fetchSpy.mockResolvedValue({ ok: true, json: async () => null });
    expect(await isLeaderboardAdmin()).toBe(false);
    getPlayerAuth.mockResolvedValue(null);
  });

  it('caches getLeaderboardFromDB responses within TTL and respects invalidate/forceRefresh', async () => {
    invalidateLeaderboardCache();
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        a: { name: '캐시학생', score: 550, timestamp: Date.now(), date: '2026-12-19' }
      })
    });
    vi.stubGlobal('fetch', fetchSpy);

    const first = await getLeaderboardFromDB('tetris');
    const second = await getLeaderboardFromDB('tetris');
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await getLeaderboardFromDB('tetris', { forceRefresh: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    invalidateLeaderboardCache('tetris');
    await getLeaderboardFromDB('tetris');
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('reads leaderboards with the signed-in player token', async () => {
    getPlayerAuth.mockResolvedValue({ uid: 'uid_1', idToken: 'school_tok' });
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchMock);
    await getLeaderboardFromDB('pacman', { forceRefresh: true });
    await getAllLeaderboardsFromDB({ forceRefresh: true });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      expect.stringContaining('/leaderboards/pacman.json?auth=school_tok'),
      expect.stringContaining('/leaderboards.json?auth=school_tok')
    ]);
    getPlayerAuth.mockResolvedValue(null);
  });

  it('signs new and improved scores with the signed-in player token', async () => {
    getPlayerAuth.mockResolvedValue({ uid: 'uid_1', idToken: 'school_tok' });
    const writes = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      if (opts?.method === 'GET') {
        return { ok: true, json: async () => ({ k1: { name: '기존학생', score: 300 } }) };
      }
      writes.push([opts.method, url]);
      return { ok: true, json: async () => ({}) };
    }));

    await submitScoreToDB('pacman', '새학생', 700);
    await submitScoreToDB('pacman', '기존학생', 900);
    expect(writes).toEqual([
      ['POST', expect.stringContaining('/pacman.json?auth=school_tok')],
      ['PATCH', expect.stringContaining('/pacman/k1.json?auth=school_tok')]
    ]);
    getPlayerAuth.mockResolvedValue(null);
  });

  it('keeps only well-formed leaderboard fields from the cloud, on screen and in local storage', async () => {
    const markup = '<b>x</b>';
    const cloud = {
      k1: { name: '김도촌', score: 900, date: markup, timestamp: markup, memo: markup, id: markup },
      k2: { name: '이<b>슬기', score: 800, date: '2026-12-25', timestamp: 5 },
      k3: { name: '박민준', score: markup, date: { a: 1 } },
      k4: 'not an entry'
    };
    const expected = [
      { id: 'k1', name: '김도촌', score: 900 },
      { id: 'k2', name: '이b슬기', score: 800, date: '2026-12-25', timestamp: 5 },
      { id: 'k3', name: '박민준', score: 0 }
    ];
    const stored = () => JSON.parse(localStorage.getItem('dochon_leaderboard_pacman'));

    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => cloud })));
    expect(await getLeaderboardFromDB('pacman', { forceRefresh: true })).toEqual(expected);
    expect(stored()).toEqual(expected);

    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ pacman: cloud }) })));
    expect(await getAllLeaderboardsFromDB({ forceRefresh: true })).toEqual({ pacman: expected });
    expect(stored()).toEqual(expected);
  });
});
