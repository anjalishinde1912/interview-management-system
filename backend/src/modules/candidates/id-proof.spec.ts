import { IdProofType } from '@prisma/client';
import { checkIdProof, normaliseLast4 } from './id-proof';

describe('checkIdProof', () => {
  it('accepts no ID proof at all (optional for HR)', () => {
    expect(checkIdProof(null, null)).toBeNull();
    expect(checkIdProof(undefined, '')).toBeNull();
  });

  it('needs both the type and the last 4', () => {
    expect(checkIdProof(IdProofType.AADHAAR, null)).toMatch(/last 4/);
    expect(checkIdProof(null, '1234')).toMatch(/type/);
  });

  it.each([
    [IdProofType.AADHAAR, '1234', true],
    [IdProofType.AADHAAR, '12A4', false],
    [IdProofType.AADHAAR, '123', false],
    [IdProofType.PAN, '234F', true],
    [IdProofType.PAN, '2345', false],
    [IdProofType.PAN, 'F234', false],
    [IdProofType.PASSPORT, 'K123', true],
    [IdProofType.DRIVING_LICENCE, '0042', true],
    [IdProofType.VOTER_ID, 'AB12', true],
    [IdProofType.VOTER_ID, 'AB1-', false],
  ])('%s with "%s" valid=%s', (type, last4, valid) => {
    expect(checkIdProof(type, last4) === null).toBe(valid);
  });

  it('never accepts more than 4 characters (no full ID numbers)', () => {
    for (const type of Object.values(IdProofType)) {
      expect(checkIdProof(type, '123412341234')).not.toBeNull();
    }
  });
});

describe('normaliseLast4', () => {
  it('upper-cases and removes spaces', () => {
    expect(normaliseLast4(' 23 4f ')).toBe('234F');
  });
});
