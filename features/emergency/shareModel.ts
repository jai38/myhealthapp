// EM-01 §7 Share Card: what the shared image or PDF holds. Pure. Built from the card as the person set it
// (cardAsShown), then only what the two ticks allow: with "Include emergency contact" off there is no contact
// section at all (not even "No emergency contact"); with "Include date of birth" off there is no date of birth
// or age. Made on the phone: nothing is uploaded, and there is no link or QR code. The image view and the PDF
// are both drawn from this one model, so what a test reads here is what is shared.
import { t } from '../../design/strings';
import type { EmergencyCard } from '../../services/emergency/emergency-card-types';
import {
  allergiesEmptyText,
  allergyParts,
  bloodGroupLine,
  contactOf,
  genderWord,
  implantDetail,
  longDate,
  longDateOf,
  medicineParts,
  type ContactView,
} from './cardModel';
import { cardAsShown } from './medicalIdModel';

export interface ShareOptions {
  includeContact: boolean;
  includeDob: boolean;
}
// Release review D02: the contact's number and the date of birth leave the phone only when the person ticks them.
export const DEFAULT_SHARE_OPTIONS: ShareOptions = { includeContact: false, includeDob: false };

export type ShareKind = 'image' | 'pdf';

export interface ShareLine {
  title: string;
  detail: string | null;
  /** "Severe". */
  trailing: string | null;
}
export interface ShareSection {
  id: 'allergies' | 'medicines' | 'conditions' | 'implants';
  title: string;
  help: string;
  lines: ShareLine[];
  /** Shown instead of lines when there are none; never a blank section. */
  emptyText: string | null;
}
export interface ShareModel {
  title: string;
  name: string | null;
  /** "Born 12 Mar 1992 (34)" only when the date of birth is included. */
  born: string | null;
  gender: string | null;
  bloodGroup: string;
  sections: ShareSection[];
  /** null when left off, or when none is saved and nothing can be shown. */
  contact: ContactView | null;
  footer: string;
}

/** "Born 12 Mar 1992 (34)": the date of birth alone, without the gender that bornLine adds. */
function bornOnly(card: EmergencyCard): string | null {
  const { dateOfBirth, age } = card.person;
  if (!dateOfBirth) return null;
  return age !== null && age !== undefined ? t('ecard.born', { date: longDate(dateOfBirth), age }) : t('ecard.bornNoAge', { date: longDate(dateOfBirth) });
}

/** "Not confirmed" and, for a Not sure condition the person switched on, "Not sure". */
function conditionDetail(c: EmergencyCard['conditions']['items'][number]): string | null {
  const parts = [c.notConfirmed || c.certainty === 'SUSPECTED' ? t('ecard.conditions.notConfirmed') : null, c.status === 'NOT_SURE' ? t('ecard.kind.notSure') : null].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function buildShareModel(source: EmergencyCard, options: ShareOptions, now: Date, timeZone?: string): ShareModel {
  const card = cardAsShown(source);
  const made = longDateOf(now.toISOString(), timeZone);
  const sections: ShareSection[] = [
    {
      id: 'allergies',
      title: t('ecard.section.allergies'),
      help: t('ecard.section.allergiesHelp'),
      lines: card.allergies.items.map((a) => {
        const p = allergyParts(a);
        return { title: p.name, detail: p.detail, trailing: p.severity };
      }),
      emptyText: allergiesEmptyText(card),
    },
    {
      id: 'medicines',
      title: t('ecard.section.medicines'),
      help: t('ecard.section.medicinesHelp'),
      lines: card.medicines.items.map((m) => {
        const p = medicineParts(m);
        return { title: p.name, detail: p.detail || null, trailing: null };
      }),
      emptyText: card.medicines.emptyText ?? t('ecard.medicines.empty'),
    },
    {
      id: 'conditions',
      title: t('ecard.section.conditions'),
      help: t('ecard.section.conditionsHelp'),
      lines: card.conditions.items.map((c) => ({ title: c.name, detail: conditionDetail(c), trailing: null })),
      emptyText: card.conditions.emptyText ?? t('ecard.conditions.empty'),
    },
  ];
  if (card.implants.items.length > 0) {
    sections.push({
      id: 'implants',
      title: t('ecard.section.implants'),
      help: t('ecard.section.implantsHelp'),
      lines: card.implants.items.map((i) => ({ title: i.name, detail: implantDetail(i) || null, trailing: null })),
      emptyText: null,
    });
  }
  const name = card.person.name?.trim() || null;
  return {
    title: t('ecard.title'),
    name,
    born: options.includeDob ? bornOnly(card) : null,
    gender: genderWord(card.person.gender),
    bloodGroup: bloodGroupLine(card),
    sections,
    contact: options.includeContact ? contactOf(card) : null,
    footer: name ? t('ecard.share.footer', { name, date: made }) : t('ecard.share.footerNoName', { date: made }),
  };
}

/** Every word the shared image or PDF shows, in order: what a test reads to prove an item is not in it. */
export function shareModelText(m: ShareModel): string {
  const parts: (string | null)[] = [m.title, m.name, m.born, m.gender, m.bloodGroup];
  for (const s of m.sections) {
    parts.push(s.title, s.help);
    if (s.lines.length === 0) parts.push(s.emptyText);
    for (const l of s.lines) parts.push(l.title, l.detail, l.trailing);
  }
  if (m.contact) parts.push(t('ecard.section.contact'), m.contact.name, m.contact.relationship, m.contact.phone);
  parts.push(m.footer);
  return parts.filter((p): p is string => !!p).join('\n');
}


export interface SharePreviewLine {
  id: string;
  /** "Emergency contact: Not included" or "Allergies: 2". */
  text: string;
}

/**
 * The "What leaves your phone" lines. Read from the model that the image and the PDF are drawn from, so the
 * preview can never say something the file does not (release review D02).
 */
export function sharePreviewLines(m: ShareModel): SharePreviewLine[] {
  const lines: SharePreviewLine[] = [
    { id: 'person', text: t('ecard.share.previewPerson', { name: m.name ?? t('ecard.share.previewNoName'), blood: m.bloodGroup }) },
    ...m.sections.map((s) => ({ id: s.id, text: t('ecard.share.previewCount', { section: s.title, count: String(s.lines.length) }) })),
    { id: 'dob', text: m.born ? t('ecard.share.previewDobOn', { born: m.born }) : t('ecard.share.previewDobOff') },
    {
      id: 'contact',
      text: m.contact ? t('ecard.share.previewContactOn', { name: m.contact.name ?? '', phone: m.contact.phone ?? '' }).trim() : t('ecard.share.previewContactOff'),
    },
  ];
  return lines;
}
