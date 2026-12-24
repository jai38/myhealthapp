// Phone numbers for S01 v1.2 (country picker) with a maintained library
// (libphonenumber-js, the mobile-only metadata). India keeps the locked rule from S01:
// 10 digits starting 6–9, a pasted +91, 91, leading 0, spaces and dashes removed.
// Other countries use that country's mobile rules. No React, no network, nothing logged.
import { AsYouType, parsePhoneNumberFromString } from 'libphonenumber-js/mobile';
import type { CountryCode } from 'libphonenumber-js';
import { countryOf, isRegion, regionFromInternational } from './countries';
import type { Region } from './countries';
import { formatIndianMobile, normalizeIndianMobile } from './signinModel';

export interface PhoneNumber {
  region: Region;
  /** National digits without the trunk 0 ("7911123456"). */
  national: string;
  /** "+447911123456": what the API is sent. */
  e164: string;
}

/** The number and its country, or null. A pasted "+…" number is read as that country's. */
export function parseMobile(input: string, region: Region): PhoneNumber | null {
  const text = (input ?? '').trim();
  // India only at launch (T3-10): on India, a pasted foreign number is refused, never read as another country's.
  if (region === 'IN' && /^(\+|00)/.test(text) && !/^(\+|00)\s*91/.test(text.replace(/[()]/g, ''))) return null;
  const pasted = regionFromInternational(text);
  const target: Region = pasted ?? region;
  if (target === 'IN') {
    const national = normalizeIndianMobile(text);
    return national ? { region: 'IN', national, e164: `+91${national}` } : null;
  }
  if (text.startsWith('+') && !pasted) return null;
  const p = parsePhoneNumberFromString(text, target as CountryCode);
  if (!p || p.countryCallingCode !== countryOf(target).dial) return null;
  const type = p.getType();
  if (!p.isValid() || (type !== 'MOBILE' && type !== 'FIXED_LINE_OR_MOBILE')) return null;
  return { region: target, national: p.nationalNumber, e164: p.number };
}

/** True when the digits parse as a mobile number for `region` (S01 checks this on Continue). */
export function isValidMobile(input: string, region: Region): boolean {
  return parseMobile(input, region) !== null;
}

/** Room for an over-long entry: it is shown whole and refused on Continue, never cut to a different, valid number. */
const FIELD_MAX_DIGITS = 15;

/**
 * The field's digits as the user types or pastes: only digits, a pasted "+44…" or leading 0
 * removed. Never judges the number (S01 v1.1: checked on Continue, not while typing) and never
 * shortens it to fit (T01-05). `previous` is what the field held: a bare "91" is read as the
 * country code only in pasted text, never when one more digit is typed.
 */
export function fieldDigits(input: string, region: Region, previous?: string): { region: Region; digits: string } {
  const text = input ?? '';
  if (region === 'IN') {
    // India first (T3-09, T3-10): "+91 0…", "0091 …", "(+91) …" are one number, and nothing switches the country.
    let n = text.replace(/\D/g, '');
    const plus = /^\s*\(?\+\s*91/.test(text);
    const typed = previous !== undefined && n.length === previous.length + 1;
    const extraTyped = typed && !plus && n.length >= 12 && n.startsWith('91');
    const clean = extraTyped ? null : normalizeIndianMobile(text);
    if (clean) return { region, digits: clean };
    if (plus || (!extraTyped && n.length >= 12 && n.startsWith('91'))) n = n.slice(2);
    if (n.length > 10 && n.startsWith('0')) n = n.slice(1);
    return { region, digits: n.slice(0, FIELD_MAX_DIGITS) };
  }
  const pasted = regionFromInternational(text);
  const target = pasted ?? region;
  let d = text.replace(/\D/g, '');
  if (pasted) {
    d = d.slice(countryOf(pasted).dial.length);
    // "+44 (0) 7911…": a trunk 0 after the code is dropped.
    if (pasted !== 'IN' && d.startsWith('0')) d = d.slice(1);
  } else if (target === 'IN') {
    const clean = normalizeIndianMobile(text);
    if (clean) return { region: target, digits: clean };
    if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
    if (d.length > 10 && d.startsWith('0')) d = d.slice(1);
    return { region: target, digits: d.slice(0, FIELD_MAX_DIGITS) };
  } else if (d.startsWith('0')) {
    d = d.slice(1);
  }
  return { region: target, digits: d.slice(0, FIELD_MAX_DIGITS) };
}

/** The number in the field, ready to send, or null. On +91 it must be exactly 10 digits (T01-05). */
export function parseFieldNumber(digits: string, region: Region): PhoneNumber | null {
  if (region === 'IN' && digits.length > 10) return null;
  return parseMobile(digits, region);
}

/** The number as the field shows it: "98765 43210", "7911 123456". */
export function formatNational(region: Region, digits: string): string {
  if (region === 'IN') return formatIndianMobile(digits);
  // Format as an international number and drop the code, so the national grouping shows
  // without a trunk 0 ("7911 123456").
  const dial = countryOf(region).dial;
  const shown = new AsYouType().input(`+${dial}${digits}`);
  const rest = shown.replace(new RegExp(`^\\+${dial}\\s?`), '');
  return rest === '' && digits !== '' ? digits : rest;
}

/** S02's full number with its code: "+44 7911 123456". */
export function formatInternational(region: Region, digits: string): string {
  return `+${countryOf(region).dial} ${formatNational(region, digits)}`.trim();
}

/** "+44 ••••• •3456": the masked number on S03 and A03. */
export function maskMobile(region: Region, digits: string): string {
  return `+${countryOf(region).dial} ••••• •${digits.replace(/\D/g, '').slice(-4)}`;
}

/**
 * A stored "+447911123456" back to its country and digits (resuming S03 after the app closed).
 * Returns null for anything that is not on the country list.
 */
export function splitE164(e164: string | undefined | null): { region: Region; national: string } | null {
  const region = regionFromInternational(e164 ?? '');
  if (!region) return null;
  const national = (e164 ?? '').replace(/\D/g, '').slice(countryOf(region).dial.length);
  return isRegion(region) ? { region, national } : null;
}
