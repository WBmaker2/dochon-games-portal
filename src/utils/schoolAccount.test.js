import { describe, expect, it } from 'vitest';
import { getSignInErrorMessage, isSchoolAccount } from './schoolAccount';

describe('isSchoolAccount', () => {
  it.each(['student@dc.es.kr', 'Student@DC.ES.KR'])('accepts %s', (email) => {
    expect(isSchoolAccount({ email, emailVerified: true })).toBe(true);
  });

  it.each(['a@gmail.com', 'a@xdc.es.kr', 'a@sub.dc.es.kr', 'a@dc.es.kr.example.com', 'a@dc.es.kr@dc.es.kr', '@dc.es.kr', '', null])(
    'refuses %s',
    (email) => {
      expect(isSchoolAccount({ email, emailVerified: true })).toBe(false);
    }
  );

  it('refuses unverified addresses and missing users', () => {
    expect(isSchoolAccount({ email: 'a@dc.es.kr', emailVerified: false })).toBe(false);
    expect(isSchoolAccount(null)).toBe(false);
  });
});

it('explains a blocked popup', () => {
  expect(getSignInErrorMessage({ code: 'auth/popup-blocked' })).toContain('팝업');
});
