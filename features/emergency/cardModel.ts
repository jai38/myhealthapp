// Pure model for the emergency card (EM-01 Screens A and B). No React, no clock reads. The card's facts come
// from the server already filtered to confirmed data with the person's choices applied (D14); this only words
// them. Nothing is guessed (rule 13): a missing part is left out, never filled in. "How often" uses the M01
// formatter with no new wording (D14).
import { t, type StringKey } from '../../design/strings';
import type {
  CardAllergy,
  CardCondition,
  CardImplant,
  CardMedicine,
  CardSettingsPatch,
  ChecklistKey,
  EmergencyCard,
} from '../../services/emergency/emergency-card-types';
import type { Schedule } from '../../services/medicines/medicine-types';
import { scheduleSummary } from '../medicines/medicineModel';
import { clock, dateInZone, deviceTimeZone, parseDate } from '../medicines/medicineFormat';

const JOIN = ' · ';
const join = (parts: (string | null | undefined | false)[]): string => parts.filter((p): p is string => !!p && p.trim().length > 0).join(JOIN);

/** '12 Mar 1992' from 'YYYY-MM-DD'. A date that is not one is returned as it came. */
export function longDate(date: string): string {
  const p = parseDate(date.slice(0, 10));
  if (!p) return date;
  return `${p.d} ${t(`month.${p.m}` as StringKey)} ${p.y}`;
}

/** '5 Dec 2026' for an instant, on the phone's calendar day. */
export function longDateOf(iso: string, timeZone: string = deviceTimeZone()): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return longDate(dateInZone(ms, timeZone));
}

/** '5 Dec, 11:20 AM' for an instant, on the phone's clock. */
export function updatedWhen(iso: string, timeZone: string = deviceTimeZone()): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  const day = parseDate(dateInZone(ms, timeZone));
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const hm = fmt.format(new Date(ms)).replace(/^24:/, '00:');
  if (!day) return iso;
  return `${day.d} ${t(`month.${day.m}` as StringKey)}, ${clock(hm)}`;
}

/** "Updated on this phone 5 Dec, 11:20 AM". */
export function phoneNote(receivedAt: string | null, timeZone?: string): string {
  return t('ecard.offline', { when: receivedAt ? updatedWhen(receivedAt, timeZone) : '' }).trim();
}

/** "Born 12 Mar 1992 (34) · Female". The date of birth always shows; gender only when the card carries it. */
export function bornLine(card: EmergencyCard): string | null {
  const { dateOfBirth, age, gender } = card.person;
  const born = dateOfBirth
    ? age !== null && age !== undefined
      ? t('ecard.born', { date: longDate(dateOfBirth), age })
      : t('ecard.bornNoAge', { date: longDate(dateOfBirth) })
    : null;
  return join([born, genderWord(gender)]) || null;
}

/** The gender as the person entered it. A shouting server value ("FEMALE") is only re-cased, never reworded. */
export function genderWord(gender: string | null | undefined): string | null {
  if (!gender) return null;
  const g = gender.trim();
  if (g.length === 0) return null;
  return /^[A-Z_ ]+$/.test(g) ? g.charAt(0) + g.slice(1).toLowerCase().replace(/_/g, ' ') : g;
}

export function bloodGroupLine(card: EmergencyCard): string {
  return card.bloodGroup ? t('ecard.bloodGroup', { group: card.bloodGroup.label }) : t('ecard.bloodGroupUnknown');
}

// ---- Allergies --------------------------------------------------------------------------------

const KIND_WORD: Record<CardAllergy['kind'], StringKey> = {
  ALLERGY: 'ecard.kind.allergy',
  SIDE_EFFECT: 'ecard.kind.sideEffectShort',
  NOT_SURE: 'ecard.kind.notSure',
};
const SURE_WORD: Record<'CONFIRMED' | 'SUSPECTED', StringKey> = {
  CONFIRMED: 'ecard.certainty.confirmed',
  SUSPECTED: 'ecard.certainty.notConfirmed',
};
const SEVERITY_WORD: Record<'MILD' | 'MODERATE' | 'SEVERE', StringKey> = {
  MILD: 'ecard.severity.mild',
  MODERATE: 'ecard.severity.moderate',
  SEVERE: 'ecard.severity.severe',
};

export interface AllergyParts {
  name: string;
  /** "Severe". Null when the person gave none. */
  severity: string | null;
  /** "Allergy · Doctor confirmed · rash, swelling". How sure is left out when never answered. */
  detail: string;
}

export function allergyParts(a: CardAllergy): AllergyParts {
  return {
    name: a.name,
    severity: a.severity ? t(SEVERITY_WORD[a.severity]) : null,
    detail: join([t(KIND_WORD[a.kind]), a.howSure ? t(SURE_WORD[a.howSure]) : null, a.reactions.length > 0 ? a.reactions.join(', ') : null]),
  };
}

/** The whole line, for screen readers and the shared text: "Penicillin · Allergy · Doctor confirmed · Severe". */
export function allergyLine(a: CardAllergy): string {
  const parts = allergyParts(a);
  return join([parts.name, parts.detail, parts.severity]);
}

export function allergiesEmptyText(card: EmergencyCard): string {
  if (card.allergies.emptyText) return card.allergies.emptyText;
  return card.allergies.status === 'NONE_KNOWN' ? t('ecard.allergy.noneKnown') : t('ecard.allergy.notRecorded');
}

// ---- Medicines --------------------------------------------------------------------------------

/** How often, in the M01 words. "As needed" for a when-needed medicine (EM-OD-9). */
export function howOften(m: CardMedicine): string | null {
  if (m.whenNeeded || m.schedule?.asNeeded) return t('ecard.medicines.asNeeded');
  const s = m.schedule;
  if (!s) return null;
  // scheduleSummary reads only these five fields.
  const asSchedule = {
    asNeeded: false,
    times: s.times,
    days: s.days,
    intervalDays: s.intervalDays ?? null,
    everyHours: s.everyHours ?? null,
  } as unknown as Schedule;
  return scheduleSummary(asSchedule) || null;
}

export interface MedicineParts {
  name: string;
  /** "500 mg · Every day · 8:00 AM". */
  detail: string;
}

export function medicineParts(m: CardMedicine): MedicineParts {
  return {
    name: m.nameAsWritten,
    detail: join([m.strength, m.kind === 'supplement' ? t('ecard.medicines.supplement') : null, howOften(m)]),
  };
}

export function medicineLine(m: CardMedicine): string {
  const p = medicineParts(m);
  return join([p.name, p.detail]);
}

// ---- Conditions and implants ------------------------------------------------------------------

/** "Migraine · Not confirmed". A Not sure condition (only shown when the person switched it on) says so. */
export function conditionLine(c: CardCondition): string {
  return join([c.name, c.notConfirmed || c.certainty === 'SUSPECTED' ? t('ecard.conditions.notConfirmed') : null, c.status === 'NOT_SURE' ? t('ecard.kind.notSure') : null]);
}

/** "Left chest · 2022 · Medtronic Azure": what it is is the title; no serial number is ever on the card. */
export function implantDetail(i: CardImplant): string {
  const when = i.placedYear ? (i.placedMonth ? `${t(`month.${i.placedMonth}` as StringKey)} ${i.placedYear}` : String(i.placedYear)) : null;
  return join([i.bodyLocation, when, i.brandModel]);
}

export function implantLine(i: CardImplant): string {
  return join([i.name, implantDetail(i)]);
}

// ---- Contact ----------------------------------------------------------------------------------

export interface ContactView {
  name: string | null;
  relationship: string | null;
  phone: string | null;
}

/** null when no emergency contact is saved (the card says so and offers Add). */
export function contactOf(card: EmergencyCard): ContactView | null {
  const c = card.emergencyContact;
  if (!c) return null;
  const name = c.name?.trim() || null;
  const relationship = c.relationship?.trim() || null;
  const phone = c.phone?.trim() || null;
  return name || relationship || phone ? { name, relationship, phone } : null;
}

/** The dialler address. E.164 from the server, so only the plus and digits stay. */
export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

// ---- Review and the first-time checklist ------------------------------------------------------

export function reviewedFooter(card: EmergencyCard, timeZone?: string): string | null {
  return card.review.reviewedAt ? t('ecard.footer.reviewed', { date: longDateOf(card.review.reviewedAt, timeZone) }) : null;
}

/** The amber "Review your card" line is for a card that needs it, unless the checklist is still first (EM-01 §4). */
export function showsReviewLine(card: EmergencyCard): boolean {
  if (!card.review.needsReview) return false;
  return !(card.review.reason === 'NEVER_REVIEWED' && card.checklist.needed);
}

export function reviewReasonText(card: EmergencyCard): string {
  switch (card.review.reason) {
    case 'CHANGED':
      return t('ecard.review.changed');
    case 'OVER_6_MONTHS':
      return t('ecard.review.over6');
    default:
      return t('ecard.review.never');
  }
}

export const CHECKLIST_LABEL: Record<ChecklistKey, StringKey> = {
  BLOOD_GROUP: 'ecard.setup.bloodGroup',
  ALLERGIES: 'ecard.setup.allergies',
  MEDICINES: 'ecard.setup.medicines',
  EMERGENCY_CONTACT: 'ecard.setup.contact',
};

/** Where each checklist item lives (PR-03, PR-02, Medications, PR-01). */
export const CHECKLIST_ROUTE: Record<ChecklistKey, string> = {
  BLOOD_GROUP: '/health-details',
  ALLERGIES: '/allergies',
  MEDICINES: '/medications',
  EMERGENCY_CONTACT: '/emergency-contact',
};

// ---- Edit Card --------------------------------------------------------------------------------

/** The whole hidden list after one item is shown or hidden: a list sent replaces the setting (api.md). */
export function withHidden(hidden: readonly string[], id: string, hide: boolean): string[] {
  const rest = hidden.filter((h) => h !== id);
  return hide ? [...rest, id] : rest;
}

export type HiddenKey = 'hiddenCourseIds' | 'hiddenConditionIds' | 'hiddenImplantIds';

/** A patch with only the one key that changed. */
export function hiddenPatch(card: EmergencyCard, key: HiddenKey, id: string, hide: boolean): CardSettingsPatch {
  return { [key]: withHidden(card.settings[key], id, hide) };
}

/** What a medicine's Edit Card row says under its name: strength, then how often. "As needed" for when-needed. */
export function courseSubtitle(c: { strength: string | null; whenNeeded: boolean; schedule: Schedule | null }, deviceZone: string = deviceTimeZone()): string {
  const zones = { deviceZone, today: dateInZone(Date.now(), deviceZone) };
  const often = c.whenNeeded || c.schedule?.asNeeded ? t('ecard.medicines.asNeeded') : c.schedule ? scheduleSummary(c.schedule, zones) : null;
  return join([c.strength, often]);
}

/** What a condition's Edit Card row says under its name. */
export function conditionSubtitle(c: { isPrivate: boolean; certainty: 'CONFIRMED' | 'SUSPECTED'; status: 'CURRENT' | 'PAST' | 'NOT_SURE' }): string {
  if (c.isPrivate) return t('ecard.edit.privateNotOnCard');
  if (c.certainty === 'SUSPECTED') return t('ecard.conditions.notConfirmed');
  return c.status === 'NOT_SURE' ? t('ecard.kind.notSure') : t('ecard.edit.current');
}
