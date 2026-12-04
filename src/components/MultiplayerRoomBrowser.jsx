import React, { useState, useEffect, useCallback } from 'react';
import { Copy, Check, RefreshCw } from 'lucide-react';
import { buildRoomInviteUrl } from '../utils/hybridNetworkBase';

/**
 * Shared multiplayer room browser & invite link widget.
 * Reusable across all multiplayer games (snowball, ghoulduel, microkart, piratecoin, schooltag).
 */
export default function MultiplayerRoomBrowser({
  gameId,
  signaling = null,
  roomCode = '',
  showInviteCopy = false,
  showRoomList = false,
  onSelectRoom = null
}) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);

  const loadRooms = useCallback(async () => {
    if (!signaling || typeof signaling.listRooms !== 'function') return;
    setLoading(true);
    try {
      const list = await signaling.listRooms();
      setRooms(Array.isArray(list) ? list : []);
    } catch {
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, [signaling]);

  useEffect(() => {
    if (showRoomList) {
      loadRooms();
    }
  }, [showRoomList, loadRooms]);

  const handleCopyInvite = async () => {
    if (!roomCode) return;
    try {
      const url = buildRoomInviteUrl(gameId, roomCode);
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
      {showInviteCopy && roomCode && (
        <button
          type="button"
          onClick={handleCopyInvite}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            width: '100%',
            padding: '8px 12px',
            borderRadius: '10px',
            background: inviteCopied ? 'rgba(16, 185, 129, 0.2)' : 'rgba(56, 189, 248, 0.15)',
            border: inviteCopied ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid rgba(56, 189, 248, 0.35)',
            color: inviteCopied ? '#6EE7B7' : '#BAE6FD',
            fontSize: '12px',
            fontWeight: 800,
            cursor: 'pointer'
          }}
        >
          {inviteCopied ? <Check size={14} color="#10B981" /> : <Copy size={14} />}
          <span>{inviteCopied ? '초대 링크 복사 완료!' : '🔗 초대 링크 복사 (친구에게 공유)'}</span>
        </button>
      )}

      {showRoomList && (
        <div style={{
          background: 'rgba(15, 23, 42, 0.55)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          borderRadius: '12px',
          padding: '8px 10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '12px', color: '#BAE6FD', fontWeight: 800 }}>🔓 열린 방 목록</span>
            <button
              type="button"
              onClick={loadRooms}
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 8px',
                borderRadius: '8px',
                background: 'rgba(2, 132, 199, 0.2)',
                color: '#7DD3FC',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 700
              }}
            >
              <RefreshCw size={11} />
              <span>{loading ? '조회 중' : '새로고침'}</span>
            </button>
          </div>
          {rooms.length === 0 ? (
            <p style={{ fontSize: '11px', color: '#94A3B8', margin: 0 }}>
              현재 대기 중인 방이 없어요. 새로고침하거나 방 코드를 직접 입력하세요.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '115px', overflowY: 'auto' }}>
              {rooms.map((r) => (
                <button
                  type="button"
                  key={r.code}
                  onClick={() => onSelectRoom && onSelectRoom(r.code)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: 'rgba(30, 41, 59, 0.8)',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                    color: '#E0F2FE',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 700
                  }}
                >
                  <span>👑 {r.hostName} · {r.code}</span>
                  <span style={{ fontSize: '11px', color: '#94A3B8' }}>대기 {r.guestCount}명</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
