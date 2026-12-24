// T01-22: a consent receipt stores the SHA-256 of the notice's English wording, kept in the backend
// (src/modules/legal/notice-texts.ts, api.md "GET /legal/notices"). The values below are the backend's. If a test
// here fails, the app's wording changed: the backend needs a NEW notice version, and both are updated together.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { LEGAL_DOCUMENTS } from '../features/legal/legalDocuments';
import { t } from '../design/strings';
import { HEALTH_DATA_CONSENT_VERSION, TERMS_VERSION } from '../features/signin/signinModel';

const lines = (id: string): string[] => {
  const doc = LEGAL_DOCUMENTS.find((d) => d.id === id)!;
  return [doc.title, ...doc.blocks.flatMap((b) => (b.kind === 'list' ? b.items.map((i) => `- ${i}`) : [b.text]))];
};
const sha256 = (parts: string[]) => createHash('sha256').update(parts.join('\n'), 'utf8').digest('hex');

describe('the notice wording matches the hashes the server stores', () => {
  it('Terms and Privacy Policy', () => {
    expect(TERMS_VERSION).toBe('2026-11-terms-privacy-v1');
    expect(sha256([t('s01.terms'), ...lines('terms-of-use'), ...lines('privacy-policy')])).toBe('38cb79fcaaffe293fd3d2da0979ab08901f16f731aabf99e19b9c7ebc482dd62');
  });
  it('health data consent v2', () => {
    expect(HEALTH_DATA_CONSENT_VERSION).toBe('2026-12-health-data-v2');
    expect(sha256([t('s03.consent'), ...lines('health-data-consent')])).toBe('71aa82cf6cab7955ce3ae4904176ebecfeaaaa80ccf28754b5ab65c754342c11');
  });
  it('family access', () => {
    const keys = ['fam.child.consentTitle', 'fam.child.consentBody', 'fam.child.declaration', 'fam.child.declarationNote', 'fam.req.full1', 'fam.req.full2', 'fam.req.full3', 'fam.req.view1', 'fam.req.view2', 'fam.req.control', 'fam.req.controlBody'] as const;
    expect(sha256(keys.map((k) => t(k)))).toBe('bf66d997ff8066baf5b207b3d8c4aa195b3af66adb357126bd624bb3e33e9f4d');
  });
});
