import React from 'react';
import { Lock } from 'lucide-react';
import { isFirebaseAuthConfigured } from '../utils/firebaseAuth';

/**
 * Extracted teacher admin authentication modal used by LeaderboardModal.
 */
export default function LeaderboardAdminAuthModal({
  isOpen,
  emailInput,
  passwordInput,
  authError,
  authLoading,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onClose
}) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        backdropFilter: 'blur(8px)',
        zIndex: 100000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="교사 관리자 로그인"
        style={{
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
        }}
      >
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
              onClick={onClose}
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
          <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              type="email"
              placeholder="교사 이메일"
              value={emailInput}
              onChange={(e) => onEmailChange(e.target.value)}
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
              onChange={(e) => onPasswordChange(e.target.value)}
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
                onClick={onClose}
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
  );
}
