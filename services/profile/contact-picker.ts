// "Pick from contacts" on the emergency contact screen (EM-01, D22). The phone's own contact picker opens when
// the person taps the button, they choose ONE contact, and only that contact comes back: the app never asks for
// access to the address book, never lists contacts and never reads anyone else. Nothing is kept or sent from
// here; the name and number only prefill the form, and the person confirms before Save.
//
// `presentContactPickerAsync` is a system picker on both phones (iOS CNContactPickerViewController, Android
// ACTION_PICK), which needs no contacts permission. The expo-contacts config plugin, which adds read and write
// contacts permissions, is deliberately NOT used. expo-contacts is imported only when the button is tapped.

import { withAyoreniOpenedUi } from '../security/app-lock';

export interface PickedContact {
  name: string | null;
  /** Digits, with a leading + kept. null when the chosen contact has no number. */
  phone: string | null;
}

/** Resolves to the chosen contact, or null when the person closed the picker. Rejects when it cannot open. */
export type ContactPicker = () => Promise<PickedContact | null>;

/** The parts of the picked contact this app reads. Everything else the picker returns is dropped here. */
interface RawContact {
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phoneNumbers?: { number?: string | null; digits?: string | null; label?: string | null; isPrimary?: boolean | null }[] | null;
}

/** "+91 98765 43210" and "(098) 765-4321" become "+919876543210" and "0987654321". */
export function cleanPhone(raw: string): string {
  const trimmed = raw.trim();
  return (trimmed.startsWith('+') ? '+' : '') + trimmed.replace(/\D/g, '');
}

/** Reads only the name and one phone number (a mobile one first, then the primary, then the first) from the picked contact. */
export function pickedFrom(raw: RawContact): PickedContact {
  const name = (raw.name ?? [raw.firstName, raw.lastName].filter(Boolean).join(' ')).trim() || null;
  const numbers = (raw.phoneNumbers ?? []).filter((p) => (p.number ?? p.digits ?? '').trim() !== '');
  const chosen = numbers.find((p) => /mobile|cell/i.test(p.label ?? '')) ?? numbers.find((p) => p.isPrimary) ?? numbers[0];
  const phone = chosen ? cleanPhone(chosen.number ?? chosen.digits ?? '') : '';
  return { name, phone: phone.replace(/\+/g, '').length > 0 ? phone : null };
}

/** The phone's own picker. One call; no permission request, no contact lookup. */
export const devicePicker: ContactPicker = async () => {
  const Contacts = await import('expo-contacts/legacy');
  const chosen = await withAyoreniOpenedUi(() => Contacts.presentContactPickerAsync());
  return chosen ? pickedFrom(chosen) : null;
};
