// S01 v1.2: the country list, the search and the per-country number rules.
import { describe, expect, it } from 'vitest';
import { COUNTRIES, allCountriesAtoZ, commonCountries, countryShortName, deviceRegion, regionFromInternational, searchCountries } from '../features/signin/countries';
import { fieldDigits, formatInternational, formatNational, isValidMobile, maskMobile, parseFieldNumber, parseMobile, splitE164 } from '../features/signin/phoneNumber';
import { formatWait } from '../features/signin/signinModel';

describe('countries', () => {
  it('covers India, the EU/EEA and the UK, each with its own code', () => {
    expect(COUNTRIES).toHaveLength(32);
    expect(new Set(COUNTRIES.map((c) => c.dial)).size).toBe(32);
    expect(commonCountries()[0]!.region).toBe('IN');
    // The board's COMMON list, in its order (A-S01-04).
    expect(commonCountries().map((c) => c.region)).toEqual(['IN', 'GB', 'DE', 'FR', 'ES', 'IT']);
    expect(allCountriesAtoZ()[0]!.region).toBe('AT');
  });
  it('search finds everyday names and codes with or without the plus (AT-S12-14)', () => {
    expect(searchCountries('uk')[0]!.region).toBe('GB');
    expect(searchCountries('England')[0]!.region).toBe('GB');
    expect(searchCountries('Holland')[0]!.region).toBe('NL');
    expect(searchCountries('44').map((c) => c.region)).toContain('GB');
    expect(searchCountries('+44').map((c) => c.region)).toEqual(['GB']);
    expect(searchCountries('zzz')).toEqual([]);
    expect(searchCountries('')).toHaveLength(32);
  });
  it('always opens on India, whatever the phone region (owner, 21 Dec 2026)', () => {
    expect(deviceRegion()).toBe('IN');
  });
  it('reads a pasted +code, longest first', () => {
    expect(regionFromInternational('+44 7911 123456')).toBe('GB');
    expect(regionFromInternational('+353 85 012 3456')).toBe('IE');
    expect(regionFromInternational('+1 555')).toBeNull();
    expect(regionFromInternational('7911123456')).toBeNull();
  });
  it('the error uses the short name', () => {
    expect(countryShortName('GB')).toBe('UK');
    expect(countryShortName('DE')).toBe('Germany');
  });
});

describe('phone numbers by country', () => {
  it('India keeps the locked rule', () => {
    expect(parseMobile('+91 98765 43210', 'IN')?.e164).toBe('+919876543210');
    expect(parseMobile('09876543210', 'IN')?.national).toBe('9876543210');
    expect(isValidMobile('5876543210', 'IN')).toBe(false);
  });
  it('other countries use their own mobile rules', () => {
    expect(parseMobile('07911 123456', 'GB')?.e164).toBe('+447911123456');
    expect(parseMobile('7911123456', 'GB')?.national).toBe('7911123456');
    expect(isValidMobile('791112', 'GB')).toBe(false);
    expect(isValidMobile('9876543210', 'GB')).toBe(false);
    // India only (T3-10): on India a pasted foreign number is refused, not read as that country's.
    expect(parseMobile('+49 1512 3456789', 'IN')).toBeNull();
    expect(parseMobile('+1 202 555 0100', 'GB')).toBeNull();
  });
  it('on India a pasted +44 never switches the country (T3-10)', () => {
    expect(fieldDigits('+44 7911 123456', 'IN').region).toBe('IN');
    expect(fieldDigits('07911123456', 'GB')).toEqual({ region: 'GB', digits: '7911123456' });
    expect(fieldDigits('+91 98765 43210', 'GB')).toEqual({ region: 'IN', digits: '9876543210' });
  });
  it('shows the number in the country format and masks it', () => {
    expect(formatNational('GB', '7911123456')).toBe('7911 123456');
    expect(formatInternational('GB', '7911123456')).toBe('+44 7911 123456');
    expect(formatInternational('IN', '9876543210')).toBe('+91 98765 43210');
    expect(maskMobile('GB', '7911123456')).toBe('+44 ••••• •3456');
    expect(splitE164('+447911123456')).toEqual({ region: 'GB', national: '7911123456' });
    expect(splitE164('+15555550100')).toBeNull();
  });
  it('waits are shown as m:ss, or h:mm:ss past an hour', () => {
    expect(formatWait(580)).toBe('9:40');
    expect(formatWait(86400)).toBe('24:00:00');
  });
});

// T01-05: an over-long number was cut to its first 10 digits, and the code went to a different number.
describe('T01-05: a number longer than 10 digits is refused, never cut', () => {
  const send = (text: string, previous?: string) => parseFieldNumber(fieldDigits(text, 'IN', previous).digits, 'IN')?.e164 ?? null;
  it('keeps every digit and sends nothing', () => {
    for (const text of ['98765432109', '98765 432109', '+91 98765432109', '919876543210999', '91919876543210']) expect(send(text)).toBeNull();
    expect(fieldDigits('98765432109', 'IN').digits).toBe('98765432109');
    expect(formatNational('IN', '98765432109')).toBe('98765 432109');
  });
  it('still reads spaces, a leading 0 and a pasted +91, 91 or 0091', () => {
    for (const text of ['98765 43210', '098765-43210', '+91 98765 43210', '+91 098765 43210', '919876543210', '0091 98765 43210']) expect(send(text, '')).toBe('+919876543210');
  });
  it('a 12th digit typed by hand is not read as a pasted 91', () => {
    // "91987 65432" is a number in its own right; two more digits must not turn it into another one.
    expect(fieldDigits('91987 654321 0', 'IN', '91987654321').digits).toBe('919876543210');
    expect(send('91987 654321 0', '91987654321')).toBeNull();
  });
});
