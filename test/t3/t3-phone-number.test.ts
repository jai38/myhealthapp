// T3 hardening (Dec 2026): the mobile number field (S01, change number, family). India only (owner, 21 Dec 2026).
// A failing test names a finding in docs/testing/hardening-2026-12/t3/findings.md (the id is in the test name).
import { describe, expect, it } from 'vitest';
import { fieldDigits, parseMobile } from '../../features/signin/phoneNumber';

const typed = (text: string) => fieldDigits(text, 'IN');

describe('pasted Indian numbers that already work (regressions)', () => {
  it.each([
    ['+91 98765 43210', '9876543210'],
    ['+91-98765-43210', '9876543210'],
    ['91 98765 43210', '9876543210'],
    ['098765 43210', '9876543210'],
    ['919876543210', '9876543210'],
    ['98765 43210', '9876543210'],
  ])('%s', (input, digits) => {
    expect(typed(input)).toEqual({ region: 'IN', digits });
  });
});

describe('T3-09 pasted formats the field gets wrong', () => {
  it('+91 with a trunk 0 ("+91 09876543210") is the same number', () => {
    expect(typed('+91 09876543210').digits).toBe('9876543210');
  });

  it('the 00 international prefix ("0091 98765 43210") is the same number', () => {
    expect(typed('0091 98765 43210').digits).toBe('9876543210');
  });

  it('the field takes a pasted "(+91) 98765-43210" (17 characters) whole', async () => {
    // S01MobileNumber and NumberViews set maxLength={16}: the paste is cut to "(+91) 98765-4321" and a digit is lost.
    const { readFileSync } = await import('node:fs');
    for (const file of ['features/signin/S01MobileNumber.tsx', 'features/security/NumberViews.tsx']) {
      const max = Number(/maxLength=\{(\d+)\}/.exec(readFileSync(file, 'utf8'))?.[1]);
      expect(max, file).toBeGreaterThanOrEqual('+91 (0) 98765 43210'.length);
    }
  });

  it('an 11th digit typed by mistake does not turn a number starting 91 into another number', () => {
    // 91987 65432 is a valid mobile. One more key press ("919876543210" is the +91 form, 11 digits is not):
    const after = typed('91987 654321').digits;
    expect(after.startsWith('9198765432')).toBe(true);
  });
});

describe('T3-10 India only: a pasted foreign number does not switch the country', () => {
  it('"+44 7911 123456" leaves the field on India', () => {
    expect(typed('+44 7911 123456').region).toBe('IN');
  });

  it('a foreign number is never accepted for sign-in', () => {
    expect(parseMobile('+44 7911 123456', 'IN')).toBeNull();
  });
});
