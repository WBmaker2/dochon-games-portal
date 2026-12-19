import React, { useState, useRef, useEffect } from 'react';
import { RotateCcw } from 'lucide-react';

/**
 * Shared rematch button for all 5 multiplayer games.
 * Includes a short cooldown guard to prevent accidental double-triggers on classroom tablets.
 */
export default function MultiplayerRematchButton({
  onRematch,
  label = '재경기 (Rematch)',
  waitingLabel = '재경기 준비 중...',
  disabled = false,
  className = '',
  style = {}
}) {
  const [coolingDown, setCoolingDown] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = () => {
    if (disabled || coolingDown || typeof onRematch !== 'function') return;
    setCoolingDown(true);
    onRematch();
    timerRef.current = setTimeout(() => setCoolingDown(false), 900);
  };

  const isDisabled = disabled || coolingDown;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isDisabled}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        padding: '10px 16px',
        borderRadius: '12px',
        border: '1px solid rgba(56, 189, 248, 0.5)',
        background: 'linear-gradient(135deg, #0284C7, #2563EB)',
        color: '#FFFFFF',
        fontSize: '13px',
        fontWeight: 900,
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        opacity: isDisabled ? 0.65 : 1,
        ...style
      }}
    >
      <RotateCcw size={14} />
      <span>{coolingDown ? waitingLabel : label}</span>
    </button>
  );
}
