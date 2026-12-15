import { digitsOnly, maskPhone, toE164 } from './phone';

describe('toE164', () => {
  it.each([
    ['98765 43210', '+919876543210'],
    ['098765-43210', '+919876543210'],
    ['+91 98765 43210', '+919876543210'],
    ['0091 9876543210', '+919876543210'],
    ['+44 20 7946 0958', '+442079460958'],
  ])('normalises %s to %s', (input, expected) => {
    expect(toE164(input, 'IN')).toBe(expected);
  });

  it.each(['', '   ', '12345', 'not a phone', '+91 12'])('rejects %p', (input) => {
    expect(toE164(input, 'IN')).toBeNull();
  });
});

describe('maskPhone', () => {
  it('keeps the country code and the last 4 digits only', () => {
    expect(maskPhone('+919876543210')).toBe('+91 ••••••3210');
  });
});

describe('digitsOnly', () => {
  it('strips everything but digits', () => {
    expect(digitsOnly('+91 (987) 654-3210')).toBe('919876543210');
  });
});
