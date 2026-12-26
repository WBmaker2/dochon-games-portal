import React, { Fragment } from 'react';
import { LogOut } from 'lucide-react';
import { useSchoolAccess } from '../hooks/useSchoolAccess';
import { SCHOOL_EMAIL_DOMAIN } from '../utils/schoolAccount';
import { schoolAuthClient } from '../utils/schoolAuth';

function GatedPortal({ authClient, children }) {
  const { status, user, signingIn, error, signIn, signOut, continueAsUser } = useSchoolAccess(authClient);

  if (status === 'ready') {
    return (
      <>
        <div className="school-account-bar">
          {error && <span role="alert">{error}</span>}
          <span className="school-account-email">{user.email}</span>
          <button type="button" onClick={signOut} className="school-account-logout">
            <LogOut size={14} aria-hidden="true" />
            로그아웃
          </button>
        </div>
        <Fragment key={user.uid}>{children}</Fragment>
      </>
    );
  }

  return (
    <main className="school-login">
      <section className="school-login-card">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" width="88" height="88" />
        <h1>도촌 게임 포털</h1>

        {status === 'loading' && <p role="status">로그인 상태를 확인하고 있어요...</p>}

        {status === 'signedOut' && (
          <p>
            도촌초 학생과 선생님만 들어올 수 있어요.<br />
            학교 Google 계정(@{SCHOOL_EMAIL_DOMAIN})으로 로그인해 주세요.
          </p>
        )}

        {status === 'returning' && (
          <>
            <p>이 기기에서 로그인했던 계정이에요.<br />내 계정이 맞나요?</p>
            <div className="school-login-account">
              {user.displayName && <strong>{user.displayName}</strong>}
              <span>{user.email}</span>
            </div>
          </>
        )}

        {error && <p className="school-login-error" role="alert">{error}</p>}

        {status === 'signedOut' && (
          <button type="button" className="school-login-primary" onClick={signIn} disabled={signingIn}>
            {signingIn ? '로그인 중...' : '학교 Google 계정으로 로그인'}
          </button>
        )}

        {status === 'returning' && (
          <>
            <button type="button" className="school-login-primary" onClick={continueAsUser} disabled={signingIn}>
              이 계정으로 시작하기
            </button>
            <button type="button" className="school-login-secondary" onClick={signIn} disabled={signingIn}>
              {signingIn ? '로그인 중...' : '다른 계정으로 로그인'}
            </button>
          </>
        )}
      </section>
    </main>
  );
}

/** Nothing inside mounts, and no data is requested, until a school account is confirmed. */
export default function SchoolAccessGate({ authClient = schoolAuthClient, children }) {
  // Local builds without an API key cannot sign in, and the database refuses their requests.
  if (!authClient.isConfigured()) return children;
  return <GatedPortal authClient={authClient}>{children}</GatedPortal>;
}
