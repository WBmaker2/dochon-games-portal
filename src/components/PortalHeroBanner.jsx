import React from 'react';
import { Crown } from 'lucide-react';

/**
 * Interactive Hall of Fame featured champion banner extracted from App.jsx.
 */
export default function PortalHeroBanner({
  featuredGame,
  featuredChampion,
  scoreUnit,
  challengeBtnText,
  onPlayGame,
  onOpenLeaderboard
}) {
  if (!featuredGame) return null;

  return (
    <section className="portal-hero-section">
      <div className="portal-hero-banner">
        <div className="portal-hero-content">
          <div className="portal-hero-champion-box">
            <div className="portal-hero-crown">
              <Crown className="w-5 h-5 text-amber-400 fill-amber-400" />
            </div>
            <div className="portal-hero-champion-info">
              <span className="portal-hero-champion-title">
                👑 {featuredGame.title} 1위 챔피언&nbsp;&nbsp;
              </span>
              <span className="portal-hero-champion-name">
                {featuredChampion?.name || '도촌 학생'}
                <strong className="portal-hero-champion-score">
                  ({featuredChampion?.score ? featuredChampion.score.toLocaleString() : 0}{scoreUnit})
                </strong>
              </span>
            </div>
          </div>

          <div className="portal-hero-actions">
            <button
              onClick={() => onPlayGame(featuredGame.id)}
              className="btn-hero-play"
            >
              <span>{challengeBtnText}</span>
            </button>
            <button
              onClick={() => onOpenLeaderboard(featuredGame.id)}
              className="btn-hero-ranking"
            >
              <span>🏆 {featuredGame.title} 랭킹 보기</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
