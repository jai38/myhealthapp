// S01 v1.2: the country list, the search and the per-country number rules.
import { describe, expect, it } from 'vitest';
import { COUNTRIES, allCountriesAtoZ, commonCountries, countryShortName, regionFromInternational, regionFromLocale, searchCountries } from '../features/signin/countries';
import { fieldDigits, formatInternational, formatNational, isValidMobile, maskMobile, parseMobile, splitE164 } from '../features/signin/phoneNumber';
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
  it('opens on the phone region when it is on the list, else India (AT-S12-11)', () => {
    expect(regionFromLocale('en-GB')).toBe('GB');
    expect(regionFromLocale('en-IN')).toBe('IN');
    expect(regionFromLocale('en-US')).toBe('IN');
    expect(regionFromLocale(undefined)).toBe('IN');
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
    expect(parseMobile('+49 1512 3456789', 'IN')).toMatchObject({ region: 'DE', e164: '+4915123456789' });
    expect(parseMobile('+1 202 555 0100', 'GB')).toBeNull();
  });
  it('a pasted +44 switches the field to the UK and drops the code', () => {
    expect(fieldDigits('+44 7911 123456', 'IN')).toEqual({ region: 'GB', digits: '7911123456' });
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
