import { getAllLeaderboardsFromDB } from './leaderboardApi';
import { PLAYABLE_GAMES } from '../data/gamesData';

const NAME_KEY = 'dochon_profile_name';

export function getProfileName() {
  try {
    return (localStorage.getItem(NAME_KEY) || '').trim().slice(0, 16);
  } catch {
    return '';
  }
}

export function setProfileName(name) {
  const clean = String(name || '').trim().slice(0, 16);
  try {
    if (clean) localStorage.setItem(NAME_KEY, clean);
    else localStorage.removeItem(NAME_KEY);
  } catch {
    // Ignore storage failures
  }
  return clean;
}

export function computeAchievements({ totalGames = 0, firstPlaces = 0 } = {}) {
  const badges = [];
  if (totalGames >= 1) badges.push({ id: 'first_record', label: '🌱 첫 도전자' });
  if (totalGames >= 3) badges.push({ id: 'explorer_3', label: '🧭 3종 탐험가' });
  if (totalGames >= 5) badges.push({ id: 'master_5', label: '🏅 5종 마스터' });
  if (firstPlaces >= 1) badges.push({ id: 'first_crown', label: '👑 명예의 1등' });
  if (firstPlaces >= 3) badges.push({ id: 'multi_crown', label: '🔥 다관왕' });
  return badges;
}

export function getLocalProfileSummary(name) {
  const clean = String(name || '').trim();
  if (!clean) return { best: [], recent: [], firstPlaces: 0, totalGames: 0, achievements: [] };
  const best = [];
  const recent = [];
  let firstPlaces = 0;
  for (const game of PLAYABLE_GAMES) {
    try {
      const raw = localStorage.getItem(`dochon_leaderboard_${game.id}`);
      if (!raw) continue;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) continue;
      const idx = list.findIndex((r) => String(r.name || '').trim() === clean);
      if (idx === -1) continue;
      const entry = list[idx];
      const unit = game.scoreUnit || (game.id === 'dino' || game.id === 'gnome' ? 'm' : '점');
      best.push({
        gameId: game.id,
        title: game.title,
        score: Number(entry.score) || 0,
        unit,
        rank: idx + 1,
        date: entry.date || ''
      });
      recent.push({
        gameId: game.id,
        title: game.title,
        score: Number(entry.score) || 0,
        unit,
        date: entry.date || '',
        timestamp: entry.timestamp || 0
      });
      if (idx === 0) firstPlaces += 1;
    } catch {
      // Ignore malformed local cache
    }
  }
  best.sort((a, b) => a.rank - b.rank || b.score - a.score);
  recent.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
  return {
    best: best.slice(0, 5),
    recent: recent.slice(0, 5),
    firstPlaces,
    totalGames: best.length,
    achievements: computeAchievements({ totalGames: best.length, firstPlaces })
  };
}

export async function refreshProfileFromCloud(name) {
  const clean = String(name || '').trim();
  if (!clean) return getLocalProfileSummary(clean);
  try {
    await getAllLeaderboardsFromDB();
  } catch {
    // Fallback to local cache
  }
  return getLocalProfileSummary(clean);
}
