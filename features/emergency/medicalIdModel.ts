// EM-01 Screen C, the text the person copies into the phone's own Medical ID (D15). Pure: no React, no clock.
//
// Each field's text is built from the card AS THE PERSON SET IT. The server already leaves out what the person
// hid, what is private and a Not sure condition that is switched off (D14); this applies the same choices once
// more (`cardAsShown`), so a card that arrived with an item it should not hold still never reaches the clipboard
// or an image. Nothing is guessed (rule 13): a field with nothing to say has no text and its Copy is off.
import { t, type StringKey } from '../../design/strings';
import type { EmergencyCard } from '../../services/emergency/emergency-card-types';
import { allergiesEmptyText, allergyLine, conditionLine, implantLine, medicineLine } from './cardModel';

/**
 * The card with the person's choices applied once more: no hidden medicine, condition or implant, no Not sure
 * condition while that switch is off, no gender while it is hidden. Both Copy and Share Card build from this.
 */
export function cardAsShown(card: EmergencyCard): EmergencyCard {
  const { settings } = card;
  return {
    ...card,
    person: { ...card.person, gender: settings.showGender ? card.person.gender : null },
    medicines: { ...card.medicines, items: card.medicines.items.filter((m) => !settings.hiddenCourseIds.includes(m.id)) },
    conditions: {
      ...card.conditions,
      items: card.conditions.items.filter((c) => !settings.hiddenConditionIds.includes(c.id) && (c.status !== 'NOT_SURE' || settings.includeNotSureConditions)),
    },
    implants: { items: card.implants.items.filter((i) => !settings.hiddenImplantIds.includes(i.id)) },
  };
}

export type MedicalIdPlatform = 'ios' | 'android';
export type MedicalIdKey = 'conditions' | 'allergies' | 'medications' | 'bloodType' | 'notes';

export interface MedicalIdField {
  key: MedicalIdKey;
  /** The phone's own name for the field ("Allergies & Reactions" on iPhone, "Allergies" on Android). */
  label: string;
  /** The words to paste, one item per line. null when the card has nothing for it: Copy is off. */
  text: string | null;
}

const lines = (items: string[]): string | null => (items.length > 0 ? items.join('\n') : null);

/** What goes into each Medical ID field, from the card as the person set it. */
export function medicalIdText(card: EmergencyCard): Record<MedicalIdKey, string | null> {
  const shown = cardAsShown(card);
  return {
    conditions: lines(shown.conditions.items.map(conditionLine)),
    // The card's own wording for an empty list ("No known allergies" only when the person said so; otherwise
    // "Allergies not recorded"), so a Medical ID never implies there are none.
    allergies: lines(shown.allergies.items.length > 0 ? shown.allergies.items.map(allergyLine) : [allergiesEmptyText(shown)]),
    medications: lines(shown.medicines.items.map(medicineLine)),
    bloodType: shown.bloodGroup ? shown.bloodGroup.label : null,
    notes: lines(shown.implants.items.map(implantLine)),
  };
}

/** The rows for one phone's guide, in the phone's own order. Implants go into Medical Notes, which shows only when there are some. */
export function medicalIdFields(card: EmergencyCard, platform: MedicalIdPlatform): MedicalIdField[] {
  const text = medicalIdText(card);
  const keys: MedicalIdKey[] = ['conditions', 'allergies', 'medications', 'bloodType', ...(text.notes ? (['notes'] as const) : [])];
  return keys.map((key) => ({ key, label: t(`ecard.medId.${platform}.${key}` as StringKey), text: text[key] }));
}
