import { IdProofType } from '@prisma/client';

/**
 * Light format check on the LAST 4 characters of a government ID (02, business rules).
 * Only type + last 4 are ever stored; never the full number and never an image of the card.
 * - Aadhaar: 4 digits
 * - PAN (ABCDE1234F): the last 4 are 3 digits + 1 letter
 * - Others: 4 letters or digits
 */
const LAST4_PATTERNS: Record<IdProofType, RegExp> = {
  [IdProofType.AADHAAR]: /^\d{4}$/,
  [IdProofType.PAN]: /^\d{3}[A-Z]$/,
  [IdProofType.PASSPORT]: /^[A-Z0-9]{4}$/,
  [IdProofType.DRIVING_LICENCE]: /^[A-Z0-9]{4}$/,
  [IdProofType.VOTER_ID]: /^[A-Z0-9]{4}$/,
};

const HINTS: Record<IdProofType, string> = {
  [IdProofType.AADHAAR]: 'Aadhaar: enter the last 4 digits',
  [IdProofType.PAN]: 'PAN: enter the last 4 characters (3 digits and a letter, e.g. 234F)',
  [IdProofType.PASSPORT]: 'Passport: enter the last 4 letters or digits',
  [IdProofType.DRIVING_LICENCE]: 'Driving licence: enter the last 4 letters or digits',
  [IdProofType.VOTER_ID]: 'Voter ID: enter the last 4 letters or digits',
};

/** Upper-cases and strips spaces, so "23 4f" becomes "234F". */
export function normaliseLast4(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}

/** Returns an error message, or null when the pair is valid. */
export function checkIdProof(type: IdProofType | null | undefined, last4: string | null | undefined): string | null {
  const hasType = type != null;
  const hasLast4 = last4 != null && last4 !== '';
  if (!hasType && !hasLast4) return null;
  if (!hasType) return 'Choose the ID proof type for the last 4 characters you entered';
  if (!hasLast4) return 'Enter the last 4 characters of the ID proof';
  return LAST4_PATTERNS[type].test(last4) ? null : HINTS[type];
}
