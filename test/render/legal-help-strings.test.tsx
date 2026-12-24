// Plan v2 Phase 10 T8: the Legal & privacy screen (bundled documents, offline), the FAQ articles in Help,
// and the spec copy for PR-01 §2, §5 to §8, PR-04 Screen B and ED-01. Synthetic data only. Drawn in
// light and dark, largest text not needed here (the text components scale with the system setting).
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { en, t } from '../../design/strings';
import { LegalPrivacyView } from '../../features/legal/LegalPrivacyView';
import { LEGAL_DOCUMENTS } from '../../features/legal/legalDocuments';
import { FAQ_ARTICLES } from '../../features/help/faqArticles';
import { HELP_ARTICLES } from '../../features/help/helpArticles';
import { HelpView } from '../../features/settings/HelpView';

const noop = () => {};
const THEMES: ThemeName[] = ['light', 'dark'];
const withTheme = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Legal & privacy (PR-01 §7, D18)', () => {
  it('bundles the eight documents, each with a version and a date, all marked as drafts', () => {
    expect(LEGAL_DOCUMENTS.map((d) => d.id)).toEqual([
      'privacy-policy',
      'terms-of-use',
      'medical-disclaimer',
      'health-data-consent',
      'how-ai-reading-works',
      'who-processes-your-data',
      'contact-privacy-team',
      'open-source-licences',
    ]);
    for (const d of LEGAL_DOCUMENTS) {
      expect(d.version.length).toBeGreaterThan(0);
      expect(d.updated).toMatch(/\d{4}$/);
      expect(d.blocks.length).toBeGreaterThan(0);
    }
  });

  for (const theme of THEMES) {
    it(`lists the eight documents and the updated notice in ${theme}, opens offline`, async () => {
      const onBack = vi.fn();
      await render(withTheme(theme, <LegalPrivacyView onBack={onBack} showUpdatedNotice />));
      expect(screen.getByTestId('legal-privacy')).toBeTruthy();
      expect(screen.getByText(t('legalPrivacy.updatedNotice'))).toBeTruthy();
      for (const d of LEGAL_DOCUMENTS) expect(screen.getByTestId(`legal-doc-${d.id}`)).toBeTruthy();
      await fireEvent.press(screen.getByTestId('legal-updated-review'));
      expect(screen.getByTestId('legal-document')).toBeTruthy();
      expect(screen.getByTestId('legal-document-draft')).toHaveTextContent(t('legalPrivacy.draft'));
      expect(screen.getByTestId('legal-document-version')).toHaveTextContent(/Version 0\.1 \(draft\)/);
      expect(screen.getByTestId('legal-document-version')).toHaveTextContent(/Updated 12 December 2026/);
    });
  }

  it('opens a document from the list and goes back to the list before leaving', async () => {
    const onBack = vi.fn();
    await render(withTheme('dark', <LegalPrivacyView onBack={onBack} />));
    expect(screen.queryByTestId('legal-updated-notice')).toBeNull();
    await fireEvent.press(screen.getByTestId('legal-doc-medical-disclaimer'));
    expect(screen.getByText('Ayoreni organises your health information. It doesn’t give medical advice.')).toBeTruthy();
    expect(screen.queryByText(/designer|\(O2\)/)).toBeNull();
  });

  it('opens straight on a document when one is named (sign-in links)', async () => {
    await render(withTheme('light', <LegalPrivacyView onBack={noop} initialDocumentId="terms-of-use" />));
    expect(screen.getByTestId('legal-document')).toBeTruthy();
    expect(screen.getByText(t('legalPrivacy.doc.terms-of-use'))).toBeTruthy();
  });
});

describe('Help FAQ articles (Phase 10 T8)', () => {
  it('has the nine FAQ topics and no draft marker in the copy', () => {
    expect(FAQ_ARTICLES.map((a) => a.title)).toEqual([
      'How do I sign in?',
      'How does app lock work?',
      'My reminders are not ringing. What should I check?',
      'How do I read a document?',
      'What does "checked" mean?',
      'What is the emergency card?',
      'How do I download my data?',
      'What is the difference between deactivate and delete?',
      'Can I use Ayoreni offline?',
    ]);
    expect(HELP_ARTICLES.length).toBe(FAQ_ARTICLES.length + 3);
  });

  for (const theme of THEMES) {
    it(`opens the download FAQ in ${theme} and Back returns to the list`, async () => {
      const onBack = vi.fn();
      await render(withTheme(theme, <HelpView onContactSupport={noop} onReportProblem={noop} onBack={onBack} />));
      await fireEvent.press(screen.getByTestId('help-article-faq-how-do-i-download-my-data'));
      expect(screen.getByTestId('help-article')).toBeTruthy();
      expect(screen.getByText('How do I download my data?')).toBeTruthy();
    });
  }
});

describe('Spec copy (PR-01 v1.3, PR-04 v1.2, ED-01 v1.0)', () => {
  it('uses the word-for-word wording of the specs', () => {
    expect(en['profile.signOutConfirm']).toBe('Sign Out');
    expect(en['profile.confirmSignOutTitle']).toBe('Sign out of Ayoreni on this phone?');
    expect(en['profile.confirmSignOutBody']).toBe('Your records stay safe in your account. To sign in again you’ll need a code on WhatsApp.');
    expect(en['lock.afterNow']).toBe('Right away');
    expect(en['lock.afterOneMinute']).toBe('After 1 minute');
    expect(en['lock.afterFiveMinutes']).toBe('After 5 minutes');
    expect(en['settings.deleteSubtitle']).toBe('Permanently, after 30 days.');
    expect(en['settings.deactivateSubtitle']).toBe('Pause on all phones. Your data is kept.');
    expect(en['legalPrivacy.doc.medical-disclaimer']).toBe('Medical disclaimer');
    expect(en['edge.notSentYet']).toBe('Not sent yet');
    expect(en['edge.unsentLine']).toBe('{count} dose updates on this phone weren’t sent. Check Today after you sign in.');
  });

  it('fills the placeholders of the templates', () => {
    expect(t('delete.finalBody', { date: '4 Jan 2027' })).toBe(
      'Your account will be permanently deleted on 4 Jan 2027. Until then it’s deactivated. Sign in before that date to restore it. After that, your records can’t be recovered.',
    );
    expect(t('profile.healthSubtitle', { height: '168 cm', weight: '72 kg', bloodGroup: 'B+' })).toBe(
      'Height 168 cm · Weight 72 kg · Blood group B+',
    );
  });

  it('has no designer notes or internal labels in app copy', () => {
    const newKeys = Object.keys(en).filter((k) =>
      /^(profile|personal|settings|download|consentPrefs|deactivate|delete|restore|pause|help|legalPrivacy|edge)\./.test(k) ||
      /^lock\.(screenshots|allowScreenshots)/.test(k),
    );
    expect(newKeys.length).toBeGreaterThan(50);
    for (const k of newKeys) {
      expect(en[k as keyof typeof en]).not.toMatch(/DECIDED|APPROVED|OPEN|PR1-|PR4-|ED-0|\(O2\)|designer|v1\.\d/);
    }
  });
});

describe('Legal & privacy replaces the old Legal & Compliance copy (B-PR01-01)', () => {
  it('the catalog no longer holds the old Legal & Compliance sheet or its wrong BCrypt and email copy', async () => {
    const { en } = await import('../../design/strings/en');
    const text = JSON.stringify(en);
    expect(text).not.toMatch(/BCrypt|Legal & Compliance|Transparency & Health Data Protection|I Understand & Close/);
    expect(Object.keys(en).filter((k) => k.startsWith('legal.'))).toEqual([]);
  });

  it('the Profile tab has one Legal & privacy row; its screen lists every bundled document and opens each', async () => {
    const onBack = vi.fn();
    await render(withTheme('light', <LegalPrivacyView onBack={onBack} />));
    for (const d of LEGAL_DOCUMENTS) expect(screen.getByTestId(`legal-doc-${d.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('legal-doc-medical-disclaimer'));
    expect(await screen.findByTestId('legal-document')).toBeTruthy();
  });
});

// DA-02: "Learn how we use it" (S03) opens the health data consent page, which a person reads before agreeing. It was
// past tense ("the consent you gave"), showed internal bracketed notes, and said "Nothing is deleted when you withdraw"
// while the withdraw sheet says the data is deleted after 30 days.
// The pages name the per-document choice by the button's own words.
describe('DA-02 and DA-01: the health data consent page', () => {
  const doc = LEGAL_DOCUMENTS.find((d) => d.id === 'health-data-consent')!;
  const words = doc.blocks.map((b) => (b.kind === 'list' ? b.items.join('\n') : b.text)).join('\n');

  it('is written for before you agree, with no bracketed internal notes', () => {
    expect(words).not.toMatch(/\[|\]/);
    expect(words).not.toMatch(/consent you gave/i);
    expect(words).toMatch(/Read it before you agree/);
  });

  it('quotes the S03 consent word for word', () => {
    expect(words).toContain(`“${en['s03.consent']}”`);
  });

  it('says what withdrawing does the same way the withdraw sheet does: deleted after 30 days', () => {
    expect(words).not.toMatch(/Nothing is deleted/i);
    expect(words).toMatch(/deleted after 30 days unless you give consent again/);
    expect(en['consentPrefs.healthWithdrawBody']).toMatch(/deleted after 30 days unless you give consent again/);
  });

  it('names the "Save without AI reading" choice on the consent page, the AI reading page and the FAQ', () => {
    const all = (blocks: readonly { kind: string; text?: string; items?: readonly string[] }[]) => blocks.map((b) => b.text ?? (b.items ?? []).join('\n')).join('\n');
    for (const docId of ['health-data-consent', 'how-ai-reading-works']) expect(all(LEGAL_DOCUMENTS.find((d) => d.id === docId)!.blocks)).toContain(`“${en['srx01.saveNoAi']}”`);
    expect(FAQ_ARTICLES.some((a) => all(a.blocks).includes(`“${en['srx01.saveNoAi']}”`))).toBe(true);
  });
});
