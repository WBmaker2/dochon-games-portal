export const SCHOOL_EMAIL_DOMAIN = 'dc.es.kr';

export const NOT_SCHOOL_ACCOUNT_MESSAGE = `학교 계정(@${SCHOOL_EMAIL_DOMAIN})으로만 들어올 수 있어요. 학교 계정으로 다시 로그인해 주세요.`;

/** Decides what the screen shows. Data access itself is enforced by database.rules.json. */
export function isSchoolAccount(user) {
  const parts = String(user?.email ?? '').toLowerCase().split('@');
  return Boolean(
    user?.emailVerified === true &&
    parts.length === 2 &&
    parts[0] &&
    parts[1] === SCHOOL_EMAIL_DOMAIN
  );
}

export function getSignInErrorMessage(error) {
  const code = String(error?.code ?? '');
  if (/popup-closed-by-user|cancelled-popup-request/.test(code)) {
    return '로그인이 끝나지 않았어요. 다시 시도해 주세요. Google 창에 차단 안내가 나왔다면 선생님께 알려 주세요.';
  }
  if (code.includes('popup-blocked')) {
    return '브라우저가 로그인 창을 막았어요. 팝업을 허용한 뒤 다시 시도해 주세요.';
  }
  if (code.includes('network-request-failed')) {
    return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  }
  return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
}
