import React from 'react';
import { Bot, Play, Users } from 'lucide-react';

/**
 * Shared quick AI fill bar for multiplayer game lobbies.
 * Shows current human headcount vs capacity, lets the host toggle/trigger
 * automatic AI bot backfill so classroom tablets don't have to wait for full rooms.
 */
export default function MultiplayerQuickFillBar({
  currentCount = 1,
  maxPlayers = 4,
  autoFillEnabled = true,
  isHost = true,
  onToggleAutoFill = null,
  onQuickStart = null,
  startLabel = 'AI 혼합으로 바로 시작',
  compact = false
}) {
  const safeCurrent = Math.max(0, Number(currentCount) || 0);
  const safeMax = Math.max(1, Number(maxPlayers) || 1);
  const missingBots = Math.max(0, safeMax - safeCurrent);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '6px' : '8px',
        width: '100%',
        padding: compact ? '8px 10px' : '10px 12px',
        borderRadius: '12px',
        background: 'rgba(15, 23, 42, 0.65)',
        border: '1px solid rgba(56, 189, 248, 0.28)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 800, color: '#E0F2FE' }}>
          <Users size={13} color="#38BDF8" />
          <span>
            참가 {safeCurrent}/{safeMax}명
          </span>
          {missingBots > 0 && (
            <span style={{ color: '#FDE68A', fontSize: '11px', fontWeight: 700 }}>
              (빈자리 AI {missingBots}명)
            </span>
          )}
        </span>

        {isHost && onToggleAutoFill && missingBots > 0 && (
          <button
            type="button"
            onClick={onToggleAutoFill}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '4px 9px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 800,
              cursor: 'pointer',
              border: autoFillEnabled ? '1px solid rgba(16, 185, 129, 0.6)' : '1px solid rgba(148, 163, 184, 0.4)',
              background: autoFillEnabled ? 'rgba(16, 185, 129, 0.2)' : 'rgba(30, 41, 59, 0.8)',
              color: autoFillEnabled ? '#6EE7B7' : '#94A3B8'
            }}
          >
            <Bot size={12} />
            <span>{autoFillEnabled ? 'AI 자동 합류 ON' : 'AI 자동 합류 OFF'}</span>
          </button>
        )}
      </div>

      {isHost && onQuickStart && missingBots > 0 && autoFillEnabled && (
        <button
          type="button"
          onClick={onQuickStart}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            width: '100%',
            padding: compact ? '7px 10px' : '9px 12px',
            borderRadius: '10px',
            border: '1px solid rgba(251, 191, 36, 0.55)',
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.85), rgba(217, 119, 6, 0.9))',
            color: '#FFFBEB',
            fontSize: '12px',
            fontWeight: 900,
            cursor: 'pointer'
          }}
        >
          <Play size={13} />
          <span>{startLabel}</span>
        </button>
      )}
    </div>
  );
}
