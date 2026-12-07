// Pure helpers for PR-04, P01 and P02.
import { describe, it, expect } from 'vitest';
import {
  deviceName, joinNames, lastUsedLabel, maskCurrentNumber, maskNewNumber, phonesSubtitle, profileSecuritySubtitle, recoverySubtitle, shortDate,
} from '../features/security/securityModel';
import type { SignedInDevice } from '../services/auth/account-security-client';

const NOW = new Date(2026, 11, 7, 10, 0);
const d = (over: Partial<SignedInDevice>): SignedInDevice => ({ id: 'x', name: 'n', label: 'Pixel 7', platform: 'android', createdAt: '2026-11-16T09:00:00Z', lastSeenAt: '2026-12-02T09:00:00Z', current: false, ...over });

describe('PR-04 model', () => {
  it('dates read "21 Nov", with the year only when it is not this year', () => {
    expect(shortDate('2026-11-21T09:00:00Z', NOW)).toBe('21 Nov');
    expect(shortDate('2025-03-04T09:00:00Z', NOW)).toBe('4 Mar 2025');
    expect(shortDate('nonsense', NOW)).toBeNull();
    expect(shortDate(undefined, NOW)).toBeNull();
  });
  it('the recovery subtitle is amber exactly when the account is less safe', () => {
    expect(recoverySubtitle({ state: 'set', madeAt: '2026-11-21T09:00:00Z' }, NOW)).toEqual({ text: 'Made 21 Nov', tone: 'plain' });
    expect(recoverySubtitle({ state: 'none' }, NOW)).toEqual({ text: 'Not set up', tone: 'amber' });
    expect(recoverySubtitle({ state: 'used', usedAt: '2026-12-03T09:00:00Z' }, NOW)).toEqual({ text: 'Used on 3 Dec · make a new one', tone: 'amber' });
    expect(recoverySubtitle({ state: 'unconfirmed' }, NOW)).toEqual({ text: 'Not confirmed as saved', tone: 'amber' });
  });
  it('the phones subtitle counts the others', () => {
    expect(phonesSubtitle([d({ current: true })])).toBe('Only this phone');
    expect(phonesSubtitle([d({ current: true }), d({ id: 'b' })])).toBe('This phone and 1 other');
    expect(phonesSubtitle([d({ current: true }), d({ id: 'b' }), d({ id: 'c' })])).toBe('This phone and 2 others');
  });
  it('the Profile row follows the worst state', () => {
    expect(profileSecuritySubtitle({ recovery: 'none', lockOn: true })).toBe('Recovery code not set up');
    expect(profileSecuritySubtitle({ recovery: 'used', lockOn: false })).toBe('Recovery code not set up');
    expect(profileSecuritySubtitle({ recovery: 'set', lockOn: false })).toBe('App lock off');
    expect(profileSecuritySubtitle({ recovery: 'set', lockOn: true })).toBe('App lock on · Recovery code set up');
  });
  it('a phone row says Active today or Last used; a web sign-in is Web browser', () => {
    expect(lastUsedLabel(d({ lastSeenAt: '2026-12-07T01:00:00' }), NOW)).toBe('Active today');
    expect(lastUsedLabel(d({}), NOW)).toBe('Last used 2 Dec');
    expect(lastUsedLabel(d({ lastSeenAt: null }), NOW)).toBe('Last used 16 Nov');
    expect(deviceName(d({ platform: 'web', label: 'anything' }))).toBe('Web browser');
    expect(deviceName(d({}))).toBe('Pixel 7');
  });
  it('joins names for the sign-out-all confirm', () => {
    expect(joinNames(['Pixel 7'])).toBe('Pixel 7');
    expect(joinNames(['Pixel 7', 'Web browser'])).toBe('Pixel 7 and Web browser');
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B and C');
  });
});

describe('number masks', () => {
  it('masks the current number from its last five digits and the new one in the middle', () => {
    expect(maskCurrentNumber('+919876543210')).toBe('+91 ••••• 43210');
    expect(maskCurrentNumber('+447911123456')).toBe('+44 ••••• 23456');
    expect(maskCurrentNumber(undefined)).toBe('');
    expect(maskNewNumber('IN', '9812345678')).toBe('+91 98••• ••678');
    expect(maskNewNumber('IN', '9876543210')).toBe('+91 98••• ••210');
  });
});
