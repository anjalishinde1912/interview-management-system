import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

/**
 * Normalises a phone number to E.164 (for example "+919876543210").
 * Numbers without a country code are read as `defaultCountry` (the office's country).
 * Returns null when the input is not a valid phone number.
 */
export function toE164(input: string, defaultCountry: string): string | null {
  const trimmed = input.trim().replace(/^00/, '+');
  if (!trimmed) return null;
  const parsed = parsePhoneNumberFromString(trimmed, defaultCountry as CountryCode);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

/** Shows the country code and the last 4 digits only, e.g. "+91 ••••••3210". */
export function maskPhone(e164: string): string {
  const parsed = parsePhoneNumberFromString(e164);
  const national = parsed ? parsed.nationalNumber : digitsOnly(e164);
  const prefix = parsed ? `+${parsed.countryCallingCode} ` : '';
  const hidden = Math.max(national.length - 4, 0);
  return `${prefix}${'•'.repeat(hidden)}${national.slice(-4)}`;
}

/** Digits only, for searching ("98765 43210" → "9876543210"). */
export function digitsOnly(input: string): string {
  return input.replace(/\D/g, '');
}
