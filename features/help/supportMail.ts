// The two emails Help opens (PR-01 §6, Phase 10 T9). Pure: what each body may hold is decided here.
//
// Contact support: the body holds only "Your reference AYR-XXXXXX". No name, number or health data.
// Report a problem: the person writes what happened; only the app version, the phone model and the reference (an id) are added. No screenshots, no records, no medicine or document names (rule 8).
import { t } from '../../design/strings';
import { HELP_EMAIL } from '../../services/config/support';

export interface MailParts {
  subject: string;
  lines: readonly string[];
}

/** mailto:support@…?subject=…&body=… with every part encoded. */
export function supportMailto({ subject, lines }: MailParts, to: string = HELP_EMAIL): string {
  const query = [`subject=${encodeURIComponent(subject)}`];
  if (lines.length > 0) query.push(`body=${encodeURIComponent(lines.join('\n'))}`);
  return `mailto:${to}?${query.join('&')}`;
}

/** Contact support: the reference and nothing else; no body at all when the reference isn't known. */
export function contactSupportMail(reference: string | null | undefined): MailParts {
  const ref = reference?.trim();
  return { subject: t('help.supportSubject'), lines: ref ? [t('help.supportReference', { reference: ref })] : [] };
}

export interface ProblemFacts {
  appVersion: string | null | undefined;
  phoneModel: string | null | undefined;
  reference: string | null | undefined;
}

/** Report a problem: a space for the person's own words, then the three facts, each only when known. */
export function reportProblemMail(facts: ProblemFacts): MailParts {
  const lines: string[] = [t('help.reportWhat'), '', ''];
  if (facts.appVersion) lines.push(t('help.reportApp', { version: facts.appVersion }));
  if (facts.phoneModel) lines.push(t('help.reportPhone', { model: facts.phoneModel }));
  if (facts.reference) lines.push(t('help.reportReference', { reference: facts.reference }));
  return { subject: t('help.reportSubject'), lines };
}
