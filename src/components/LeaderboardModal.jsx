import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getLeaderboardFromDB, filterLeaderboardByPeriod, updateScoreInDB, deleteScoreFromDB, deduplicateLeaderboard } from '../utils/leaderboardApi';
import { getProfileName } from '../utils/profile';
import {
  isFirebaseAuthConfigured,
  getStoredAdminSession,
  signInAdminWithEmail,
  clearAdminSession
} from '../utils/firebaseAuth';
import { PLAYABLE_GAMES } from '../data/gamesData';
import { Trophy, X, Crown, Medal, Zap, RefreshCw, Sparkles, Star, Heart, Lock, Edit2, Trash2, ShieldAlert } from 'lucide-react';

const PERIOD_TABS = [
  { id: 'all', label: '🏆 역대 전체' },
  { id: 'month', label: '📅 이번 달' },
  { id: 'week', label: '⚡ 이번 주' }
];

export default function LeaderboardModal({ isOpen, onClose, activeTab = 'pacman' }) {
  const [currentTab, setCurrentTab] = useState(activeTab);
  const [period, setPeriod] = useState('all');
  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);

  // Firebase Auth Admin Mode States
  const [adminSession, setAdminSession] = useState(() => getStoredAdminSession());
  const isAdminMode = Boolean(adminSession?.idToken);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [adminActionError, setAdminActionError] = useState('');

  // Inline Edit State
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editScore, setEditScore] = useState('');

  useEffect(() => {
    if (isOpen && activeTab) {
      setCurrentTab(activeTab);
      setAdminSession(getStoredAdminSession());
    }
  }, [isOpen, activeTab]);

  const loadScores = useCallback(async (tabToFetch = currentTab, showLoading = true) => {
    if (showLoading) setLoading(true);
    const data = await getLeaderboardFromDB(tabToFetch);
    setScores(data);
    if (showLoading) setLoading(false);
  }, [currentTab]);

  useEffect(() => {
    if (isOpen && currentTab) {
      loadScores(currentTab, true);
      const interval = setInterval(() => {
        loadScores(currentTab, false);
      }, 8000);
      return () => clearInterval(interval);
    }
  }, [isOpen, currentTab, loadScores]);

  // Trigger on Left Trophy Circle
  const handleTrophyClick = () => {
    if (isAdminMode) return;
    setPasswordInput('');
    setAuthError('');
    setShowAuthPrompt(true);
  };

  const handleAdminSignIn = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const session = await signInAdminWithEmail(emailInput, passwordInput);
      setAdminSession(session);
      setShowAuthPrompt(false);
      setPasswordInput('');
      setAdminActionError('');
    } catch (err) {
      setAuthError(err?.message || '인증에 실패했습니다.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogout = () => {
    clearAdminSession();
    setAdminSession(null);
    setEditingId(null);
    setAdminActionError('');
  };

  const startEditing = (item) => {
    setAdminActionError('');
    setEditingId(item.id);
    setEditName(item.name);
    setEditScore(String(item.score));
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditName('');
    setEditScore('');
  };

  const saveEditing = async (id, e) => {
    if (e) e.preventDefault();
    if (!editName.trim() || Number.isNaN(Number(editScore)) || !adminSession?.idToken) return;

    const updatedName = editName.trim();
    const updatedScore = Number(editScore);
    setAdminActionError('');

    const ok = await updateScoreInDB(currentTab, id, updatedName, updatedScore, adminSession.idToken);
    if (!ok) {
      setAdminActionError('수정 권한이 없거나 세션이 만료되었습니다. Firebase /admins/<UID> 권한을 확인하세요.');
      return;
    }

    setScores(prev => {
      const nextList = prev.map(item => String(item.id) === String(id) ? { ...item, name: updatedName, score: updatedScore } : item);
      return deduplicateLeaderboard(nextList);
    });
    setEditingId(null);
    await loadScores(currentTab, false);
  };

  const handleDelete = async (id, name, e) => {
    if (e) e.preventDefault();
    if (!adminSession?.idToken) return;
    if (!window.confirm(`[관리자 경고] '${name}' 학생의 기록을 정말 삭제하시겠습니까?\n삭제된 데이터는 Cloud DB에서 영구 삭제됩니다.`)) {
      return;
    }

    setAdminActionError('');
    const ok = await deleteScoreFromDB(currentTab, id, adminSession.idToken);
    if (!ok) {
      setAdminActionError('삭제 권한이 없거나 세션이 만료되었습니다. Firebase /admins/<UID> 권한을 확인하세요.');
      return;
    }

    setScores(prev => prev.filter(item => String(item.id) !== String(id)));
    await loadScores(currentTab, false);
  };

  const myProfileName = isOpen ? getProfileName() : '';
  const visibleScores = useMemo(
    () => filterLeaderboardByPeriod(scores, period),
    [scores, period]
  );

  if (!isOpen) return null;

  return (
    <div
      className="leaderboard-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Premium Pastel Candy Pop Container Box (Zero Horizontal Scrollbar) */}
      <div className="leaderboard-modal-box" role="dialog" aria-modal="true" aria-label="도촌초등학교 명예의 전당">
        
        {/* Vibrant Red Close Button (Top-Right Only) */}
        <button
          onClick={onClose}
          className="leaderboard-close-btn"
          title="닫기"
        >
          <X className="w-5 h-5" />
        </button>

        {/* 1-Line Balanced Header Layout */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
          
          {/* Main Title Row: Left Trophy Circle | Title | Right Sparkle Circle */}
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '10px', width: '100%' }}>
            
            {/* 🏆 Seamless Secret Hidden Trophy Graphic (Pastel Circle Background) */}
            <div
              onClick={handleTrophyClick}
              className="secret-admin-trigger"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: 'rgba(251, 191, 36, 0.25)',
                border: '1.5px solid rgba(251, 191, 36, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'default',
                userSelect: 'none',
                flexShrink: 0
              }}
              title="도촌초등학교 명예의 전당"
            >
              <Trophy style={{ width: '20px', height: '20px', color: '#FBBF24', fill: 'rgba(251, 191, 36, 0.5)' }} />
            </div>

            <h2 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#FFFFFF', margin: 0, whiteSpace: 'nowrap' }}>
              도촌초등학교 <span style={{ color: '#FBBF24' }}>명예의 전당</span>
            </h2>

            {/* Right Pastel Sparkles Circle */}
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              backgroundColor: 'rgba(253, 224, 71, 0.25)',
              border: '1.5px solid rgba(253, 224, 71, 0.6)',
              display: 'flex',
              alignItems: 'center',
              justify: 'center',
              flexShrink: 0
            }}>
              <Sparkles style={{ width: '18px', height: '18px', color: '#FDE047' }} />
            </div>
          </div>

          {/* Sub-Badges Row */}
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', width: '100%' }}>
            {/* Left Badge: Heart - 도촌어린이 랭킹 - Star */}
            <span style={{
              backgroundColor: 'rgba(244, 63, 94, 0.18)',
              color: '#FDA4AF',
              border: '1px solid rgba(244, 63, 94, 0.4)',
              padding: '4px 12px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 800,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: '6px'
            }}>
              <div style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#F43F5E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Heart style={{ width: '10px', height: '10px', color: '#FFFFFF', fill: '#FFFFFF' }} />
              </div>
              <span>도촌어린이 랭킹</span>
              <div style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#F43F5E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Star style={{ width: '10px', height: '10px', color: '#FFFFFF', fill: '#FFFFFF' }} />
              </div>
            </span>

            {/* Right Badge: Refresh - 실시간 클라우드 DB - Zap */}
            <span style={{
              backgroundColor: 'rgba(16, 185, 129, 0.18)',
              color: '#6EE7B7',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              padding: '4px 12px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 800,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: '6px'
            }}>
              <div style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <RefreshCw style={{ width: '10px', height: '10px', color: '#FFFFFF' }} />
              </div>
              <span>실시간 클라우드 DB</span>
              <div style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Zap style={{ width: '10px', height: '10px', color: '#FFFFFF', fill: '#FFFFFF' }} />
              </div>
            </span>
          </div>

          {/* Admin Mode Active Banner */}
          {isAdminMode && (
            <div style={{
              width: '100%',
              background: 'linear-gradient(135deg, #DC2626, #EF4444)',
              border: '2px solid #F87171',
              color: '#FFFFFF',
              padding: '6px 14px',
              borderRadius: '14px',
              fontSize: '11px',
              fontWeight: 900,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 4px 12px rgba(220, 38, 38, 0.4)'
            }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldAlert style={{ width: '16px', height: '16px', color: '#FDE047' }} />
                🔐 교사 관리자 모드 ({adminSession?.email || '인증됨'})
              </span>
              <button
                onClick={handleAdminLogout}
                style={{
                  backgroundColor: 'rgba(0,0,0,0.4)',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '3px 8px',
                  borderRadius: '8px',
                  fontSize: '10px',
                  cursor: 'pointer',
                  fontWeight: 700
                }}
              >
                로그아웃
              </button>
            </div>
          )}
          {adminActionError && (
            <div style={{ width: '100%', fontSize: '11px', fontWeight: 800, color: '#FCA5A5', backgroundColor: 'rgba(127, 29, 29, 0.45)', border: '1px solid rgba(248, 113, 113, 0.4)', borderRadius: '10px', padding: '6px 10px' }}>
              ⚠️ {adminActionError}
            </div>
          )}
        </div>

        {/* Future-Proof Dynamic Game Tab Bar (No horizontal scroll, wrap-enabled) */}
        <div className="leaderboard-tab-container">
          {PLAYABLE_GAMES.map(game => {
            const isActive = currentTab === game.id;
            const iconEmoji = game.iconEmoji || '🎮';
            const shortTitle = game.title.replace(/^도촌\s*/, '');
            const textColor = ['pacman', 'dino', 'earthbee'].includes(game.id) ? '#78350F' : '#FFFFFF';
            const activeCustomStyle = isActive
              ? { background: game.themeGradient || 'linear-gradient(135deg, #F59E0B, #D97706)', color: textColor }
              : {};

            return (
              <button
                key={game.id}
                onClick={() => setCurrentTab(game.id)}
                className={`leaderboard-tab-chip ${isActive ? 'active' : ''}`}
                style={activeCustomStyle}
              >
                <span style={{ fontSize: '13px' }}>{iconEmoji}</span>
                <span>{shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Season / Period Filter Tabs */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
          {PERIOD_TABS.map((tab) => {
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 800,
                  border: active ? '1px solid rgba(251, 191, 36, 0.7)' : '1px solid rgba(255, 255, 255, 0.14)',
                  background: active ? 'rgba(251, 191, 36, 0.22)' : 'rgba(15, 23, 42, 0.5)',
                  color: active ? '#FDE68A' : '#94A3B8',
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Leaderboard Score List */}
        <div className="leaderboard-score-list">
          {loading && visibleScores.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: '#FBBF24', fontSize: '12px', fontWeight: 700 }}>
              <RefreshCw style={{ width: '16px', height: '16px', display: 'inline-block', marginRight: '6px' }} />
              클라우드 DB에서 랭킹을 불러오는 중...
            </div>
          ) : visibleScores.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: '#94A3B8', fontSize: '12px', fontWeight: 700 }}>
              {period === 'all' ? (
                <>아직 등록된 랭킹 기록이 없습니다.<br />첫 번째 랭커에 도전해보세요! 🚀</>
              ) : (
                <>선택한 기간에 등록된 기록이 없습니다.<br />이번 시즌 첫 랭커에 도전해보세요! ✨</>
              )}
            </div>
          ) : (
            visibleScores.map((item, idx) => {
              const rank = idx + 1;
              let rankBadge = null;
              let rowClass = 'rank-other';
              let nameColor = '#FFFFFF';
              let scoreColor = '#FBBF24';

              if (rank === 1) {
                rowClass = 'rank-1';
                nameColor = '#78350F';
                scoreColor = '#78350F';
                rankBadge = (
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '4px', backgroundColor: '#F59E0B', color: '#FFFFFF', padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 900, flexShrink: 0 }}>
                    <div style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justify: 'center' }}>
                      <Crown style={{ width: '10px', height: '10px', color: '#FFFFFF', fill: '#FFFFFF' }} />
                    </div>
                    <span>1등</span>
                  </div>
                );
              } else if (rank === 2) {
                rowClass = 'rank-2';
                nameColor = '#0C4A6E';
                scoreColor = '#0C4A6E';
                rankBadge = (
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '4px', backgroundColor: '#0284C7', color: '#FFFFFF', padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 900, flexShrink: 0 }}>
                    <div style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justify: 'center' }}>
                      <Medal style={{ width: '10px', height: '10px', color: '#FFFFFF' }} />
                    </div>
                    <span>2등</span>
                  </div>
                );
              } else if (rank === 3) {
                rowClass = 'rank-3';
                nameColor = '#881337';
                scoreColor = '#881337';
                rankBadge = (
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '4px', backgroundColor: '#E11D48', color: '#FFFFFF', padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 900, flexShrink: 0 }}>
                    <div style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justify: 'center' }}>
                      <Medal style={{ width: '10px', height: '10px', color: '#FFFFFF' }} />
                    </div>
                    <span>3등</span>
                  </div>
                );
              } else {
                rankBadge = (
                  <div style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: '#334155', color: '#94A3B8', display: 'flex', alignItems: 'center', justify: 'center', fontSize: '11px', fontWeight: 900, flexShrink: 0 }}>
                    {rank}
                  </div>
                );
              }

              const isMe = Boolean(myProfileName) && String(item.name || '').trim() === myProfileName;
              const isEditingThis = isAdminMode && editingId === item.id;

              return (
                <div key={item.id || idx} className={`leaderboard-score-row ${rowClass}`}>
                  {isEditingThis ? (
                    <form onSubmit={(e) => saveEditing(item.id, e)} style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', padding: '6px', backgroundColor: '#0F172A', borderRadius: '12px' }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value.slice(0, 16))}
                          maxLength={16}
                          style={{ flex: 1, padding: '4px 8px', backgroundColor: '#1E293B', border: '1px solid #475569', borderRadius: '6px', color: '#FFFFFF', fontSize: '12px' }}
                          autoFocus
                          required
                        />
                        <input
                          type="number"
                          value={editScore}
                          onChange={(e) => setEditScore(e.target.value)}
                          style={{ width: '90px', padding: '4px 8px', backgroundColor: '#1E293B', border: '1px solid #475569', borderRadius: '6px', color: '#FBBF24', fontSize: '12px', textAlign: 'right' }}
                          required
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                        <button type="submit" style={{ backgroundColor: '#10B981', color: '#FFFFFF', border: 'none', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}>
                          저장
                        </button>
                        <button type="button" onClick={cancelEditing} style={{ backgroundColor: '#475569', color: '#FFFFFF', border: 'none', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', cursor: 'pointer' }}>
                          취소
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      {/* Left Side: Rank Badge + Name */}
                      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                        {rankBadge}
                        <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', minWidth: 0 }}>
                          <span style={{ fontSize: '13px', fontWeight: 900, color: nameColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span>{item.name}</span>
                            {isMe && (
                              <span style={{ fontSize: '10px', backgroundColor: 'rgba(16, 185, 129, 0.25)', color: rank <= 3 ? '#065F46' : '#6EE7B7', padding: '1px 6px', borderRadius: '9999px', fontWeight: 800 }}>
                                ⭐ 나
                              </span>
                            )}
                          </span>
                          <span style={{ fontSize: '10px', opacity: 0.7 }}>
                            {item.date || '2026-08-13'}
                          </span>
                        </div>
                      </div>

                      {/* Right Side: Score Pill with Circle Zap Icon */}
                      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <div style={{
                          display: 'flex',
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: '6px',
                          backgroundColor: 'rgba(0, 0, 0, 0.2)',
                          padding: '4px 10px',
                          borderRadius: '12px',
                          border: '1px solid rgba(255, 255, 255, 0.2)'
                        }}>
                          <div style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: 'rgba(245, 158, 11, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Zap style={{ width: '10px', height: '10px', color: scoreColor, fill: scoreColor }} />
                          </div>
                          <span style={{ fontSize: '14px', fontWeight: 900, color: scoreColor }}>
                            {item.score.toLocaleString()} <span style={{ fontSize: '10px', fontWeight: 600 }}>{currentTab === 'dino' || currentTab === 'gnome' ? 'm' : '점'}</span>
                          </span>
                        </div>

                        {isAdminMode && (
                          <div style={{ display: 'flex', gap: '4px', marginLeft: '4px' }}>
                            <button
                              type="button"
                              onClick={() => startEditing(item)}
                              title="기록 수정"
                              style={{ backgroundColor: '#0284C7', color: '#FFFFFF', border: 'none', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer' }}
                            >
                              <Edit2 style={{ width: '12px', height: '12px' }} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDelete(item.id, item.name, e)}
                              title="기록 삭제"
                              style={{ backgroundColor: '#E11D48', color: '#FFFFFF', border: 'none', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer' }}
                            >
                              <Trash2 style={{ width: '12px', height: '12px' }} />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer (No bottom Close button, 1-line horizontal text with circle icons) */}
        <div style={{ paddingTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.1)', display: 'flex', flexDirection: 'row', alignItems: 'center', justify: 'center', gap: '6px' }}>
          <div style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: 'rgba(253, 224, 71, 0.3)', display: 'flex', alignItems: 'center', justify: 'center' }}>
            <Star style={{ width: '10px', height: '10px', color: '#FDE047', fill: '#FDE047' }} />
          </div>
          <span style={{ fontSize: '11px', fontWeight: 800, color: '#FDE047' }}>도촌초등학교 게임 명예의 전당</span>
        </div>
      </div>

      {/* Firebase Auth Teacher Login Modal */}
      {showAuthPrompt && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.85)',
          backdropFilter: 'blur(8px)',
          zIndex: 100000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            backgroundColor: '#1E1B4B',
            border: '3px solid #FBBF24',
            borderRadius: '24px',
            padding: '24px',
            width: '100%',
            maxWidth: '360px',
            textAlign: 'center',
            boxShadow: '0 20px 50px rgba(0,0,0,0.8)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            color: '#FFFFFF'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '50%', backgroundColor: 'rgba(245, 158, 11, 0.2)', border: '1px solid #F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Lock style={{ width: '20px', height: '20px', color: '#FBBF24' }} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 900, margin: 0 }}>🔐 교사 관리자 로그인</h3>
              <p style={{ fontSize: '11px', color: '#94A3B8', margin: 0 }}>
                Firebase Auth 교사 계정으로 인증 후 기록 수정·삭제가 가능합니다.
              </p>
            </div>

            {!isFirebaseAuthConfigured() ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <p style={{ fontSize: '12px', color: '#FDE68A', backgroundColor: 'rgba(245, 158, 11, 0.15)', padding: '10px', borderRadius: '10px', margin: 0 }}>
                  현재 환경에 <code>VITE_FIREBASE_API_KEY</code>가 설정되지 않았습니다. `.env.example`을 참고해 Firebase 인증 키를 설정하세요.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAuthPrompt(false)}
                  style={{
                    padding: '10px 16px',
                    backgroundColor: '#334155',
                    color: '#CBD5E1',
                    fontWeight: 700,
                    fontSize: '13px',
                    border: 'none',
                    borderRadius: '12px',
                    cursor: 'pointer'
                  }}
                >
                  닫기
                </button>
              </div>
            ) : (
              <form onSubmit={handleAdminSignIn} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <input
                  type="email"
                  placeholder="교사 이메일"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  style={{
                    padding: '10px 14px',
                    backgroundColor: '#0F172A',
                    border: '1.5px solid #475569',
                    borderRadius: '12px',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '13px',
                    outline: 'none'
                  }}
                  autoFocus
                  required
                />
                <input
                  type="password"
                  placeholder="비밀번호"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  style={{
                    padding: '10px 14px',
                    backgroundColor: '#0F172A',
                    border: '1.5px solid #FBBF24',
                    borderRadius: '12px',
                    color: '#FBBF24',
                    fontWeight: 700,
                    fontSize: '14px',
                    outline: 'none'
                  }}
                  required
                />

                {authError && (
                  <p style={{ fontSize: '11px', fontWeight: 800, color: '#F87171', margin: 0 }}>{authError}</p>
                )}

                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="submit"
                    disabled={authLoading}
                    style={{
                      flex: 1,
                      padding: '10px',
                      background: 'linear-gradient(135deg, #FBBF24, #F59E0B)',
                      color: '#78350F',
                      fontWeight: 900,
                      fontSize: '13px',
                      border: 'none',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      opacity: authLoading ? 0.6 : 1
                    }}
                  >
                    {authLoading ? '인증 중...' : '로그인'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAuthPrompt(false)}
                    style={{
                      padding: '10px 16px',
                      backgroundColor: '#334155',
                      color: '#CBD5E1',
                      fontWeight: 700,
                      fontSize: '13px',
                      border: 'none',
                      borderRadius: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    취소
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
