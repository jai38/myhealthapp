// The countries a phone number can be typed for (S01 v1.2; specs/S01-S02-v1.2-country-and-sms.md).
// Launch scope (S12-OD-1, owner 2026-12-05): India, the EU/EEA and the UK. The names the user
// reads are strings (`country.<code>` in design/strings/en.ts); only search words live here.
// Pure data and rules: no React, no clock, no network.
import { en, t } from '../../design/strings';
import type { StringKey } from '../../design/strings';

export type Region =
  | 'IN' | 'GB' | 'DE' | 'FR' | 'IT' | 'ES' | 'NL' | 'IE'
  | 'AT' | 'BE' | 'BG' | 'HR' | 'CY' | 'CZ' | 'DK' | 'EE' | 'FI' | 'GR' | 'HU' | 'IS' | 'LV' | 'LI'
  | 'LT' | 'LU' | 'MT' | 'NO' | 'PL' | 'PT' | 'RO' | 'SK' | 'SI' | 'SE';

export interface Country {
  region: Region;
  /** Calling code without the plus ("44"). */
  dial: string;
  /** Shown under COMMON at the top of the picker: India, then the main European countries. */
  common: boolean;
  /** Everyday names the search also finds ("UK", "Holland"), lower case. */
  aliases: string[];
}

/** India is the default; the main European countries follow it under COMMON. */
export const DEFAULT_REGION: Region = 'IN';

export const COUNTRIES: readonly Country[] = [
  { region: 'IN', dial: '91', common: true, aliases: ['bharat', 'hindustan'] },
  { region: 'GB', dial: '44', common: true, aliases: ['uk', 'england', 'scotland', 'wales', 'northern ireland', 'britain', 'great britain'] },
  { region: 'DE', dial: '49', common: true, aliases: ['deutschland'] },
  { region: 'FR', dial: '33', common: true, aliases: [] },
  // The board's COMMON list (A-S01-04): India, UK, Germany, France, Spain, Italy.
  { region: 'ES', dial: '34', common: true, aliases: ['espana'] },
  { region: 'IT', dial: '39', common: true, aliases: ['italia'] },
  { region: 'NL', dial: '31', common: false, aliases: ['holland', 'nederland'] },
  { region: 'IE', dial: '353', common: false, aliases: ['eire'] },
  { region: 'AT', dial: '43', common: false, aliases: ['osterreich'] },
  { region: 'BE', dial: '32', common: false, aliases: ['belgique', 'belgie'] },
  { region: 'BG', dial: '359', common: false, aliases: [] },
  { region: 'HR', dial: '385', common: false, aliases: ['hrvatska'] },
  { region: 'CY', dial: '357', common: false, aliases: [] },
  { region: 'CZ', dial: '420', common: false, aliases: ['czech republic', 'czechia'] },
  { region: 'DK', dial: '45', common: false, aliases: ['danmark'] },
  { region: 'EE', dial: '372', common: false, aliases: [] },
  { region: 'FI', dial: '358', common: false, aliases: ['suomi'] },
  { region: 'GR', dial: '30', common: false, aliases: ['hellas'] },
  { region: 'HU', dial: '36', common: false, aliases: ['magyarorszag'] },
  { region: 'IS', dial: '354', common: false, aliases: [] },
  { region: 'LV', dial: '371', common: false, aliases: [] },
  { region: 'LI', dial: '423', common: false, aliases: [] },
  { region: 'LT', dial: '370', common: false, aliases: [] },
  { region: 'LU', dial: '352', common: false, aliases: [] },
  { region: 'MT', dial: '356', common: false, aliases: [] },
  { region: 'NO', dial: '47', common: false, aliases: ['norge'] },
  { region: 'PL', dial: '48', common: false, aliases: ['polska'] },
  { region: 'PT', dial: '351', common: false, aliases: [] },
  { region: 'RO', dial: '40', common: false, aliases: [] },
  { region: 'SK', dial: '421', common: false, aliases: [] },
  { region: 'SI', dial: '386', common: false, aliases: [] },
  { region: 'SE', dial: '46', common: false, aliases: ['sverige'] },
];

const BY_REGION = new Map<string, Country>(COUNTRIES.map((c) => [c.region, c]));

export function isRegion(value: string | undefined | null): value is Region {
  return typeof value === 'string' && BY_REGION.has(value);
}

export function countryOf(region: Region): Country {
  return BY_REGION.get(region)!;
}

/** "+44". */
export function dialCode(region: Region): string {
  return `+${countryOf(region).dial}`;
}

/** "United Kingdom". */
export function countryName(region: Region): string {
  return t(`country.${region}` as StringKey);
}

/** The short name an error uses: "UK" for the United Kingdom, else the country's name. */
export function countryShortName(region: Region): string {
  const key = `country.short.${region}`;
  return Object.prototype.hasOwnProperty.call(en, key) ? t(key as StringKey) : countryName(region);
}

/** The COMMON group, in order. */
export function commonCountries(): Country[] {
  return COUNTRIES.filter((c) => c.common);
}

/** ALL COUNTRIES, A to Z by the name the user reads. */
export function allCountriesAtoZ(): Country[] {
  return [...COUNTRIES].sort((a, b) => countryName(a.region).localeCompare(countryName(b.region)));
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * The picker's search: everyday names ("UK", "England", "Holland") and codes with or without
 * the plus ("44", "+44"). A word that starts with the query matches; a code that starts with the
 * digits matches. An empty query matches every country.
 */
export function searchCountries(query: string): Country[] {
  const q = fold(query);
  if (q === '') return allCountriesAtoZ();
  const digits = q.replace(/^\+/, '');
  const digitsOnly = /^\d+$/.test(digits);
  return allCountriesAtoZ().filter((c) => {
    if (digitsOnly) return c.dial.startsWith(digits);
    const names = [countryName(c.region), countryShortName(c.region), ...c.aliases].map(fold);
    return names.some((n) => n.startsWith(q) || n.split(/[\s-]+/).some((w) => w.startsWith(q)));
  });
}

/** The country whose calling code starts a pasted "+…" number, longest code first, or null. */
export function regionFromInternational(input: string): Region | null {
  const digits = (input ?? '').trim();
  if (!digits.startsWith('+')) return null;
  const rest = digits.replace(/\D/g, '');
  for (const len of [3, 2, 1]) {
    const hit = COUNTRIES.find((c) => c.dial === rest.slice(0, len));
    if (hit) return hit.region;
  }
  return null;
}

/**
 * The picker's first choice: the phone's own region when it is on the list (a UK phone opens on
 * +44), else India (AT-S12-01, AT-S12-11). `locale` is a BCP 47 tag such as "en-GB".
 */
export function regionFromLocale(locale: string | undefined | null): Region {
  const m = /[-_]([A-Za-z]{2})(?:[-_]|$)/.exec(locale ?? '');
  const code = m?.[1]?.toUpperCase();
  return isRegion(code) ? code : DEFAULT_REGION;
}

/** The phone's locale, read once; never throws. */
export function deviceRegion(): Region {
  try {
    return regionFromLocale(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return DEFAULT_REGION;
  }
}
