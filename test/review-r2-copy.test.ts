import { describe, expect, it } from 'vitest';
import { en } from '../design/strings/en';
import { t } from '../design/strings';

describe('release review R2 copy', () => {
  it('D01: the trust footer says where records live and what is never done, and does not claim they are never shared', () => {
    const s = t('auth.trustFooter');
    expect(s).toMatch(/encrypted on AWS in Mumbai/);
    expect(s).toMatch(/Google Gemini/);
    expect(s).toMatch(/never sell/i);
    expect(s).not.toMatch(/never share/i);
  });
  it('D01-a: turning AI reading off says one already being read is stopped (backend #102)', () => {
    expect(en['consentPrefs.aiWithdrawBody']).toMatch(/Turning AI reading off stops new readings, and one already being read is stopped\./);
  });
  it('V01-b: Read Again says a new reading starts, the earlier one is kept, corrections are not carried over', () => {
    const s = en['reading.readAgainBody'];
    expect(s).toMatch(/new reading starts/);
    expect(s).toMatch(/earlier reading is kept/);
    expect(s).toMatch(/corrections.*aren’t carried over/);
  });
  it('S02: no recovery string says support can recover the account', () => {
    const recovery = Object.entries(en).filter(([k]) => /^(rc|rec|a03|cn)\./.test(k) && !k.startsWith('a03.hidden'));
    for (const [k, v] of recovery) {
      expect(String(v), k).not.toMatch(/through our support team|until our support team confirms|Our team will reply/i);
    }
    expect(en['rc.noneBody']).toMatch(/no one, including our support team/);
    expect(en['rec.cantBody']).toMatch(/including our support team/);
  });
});
