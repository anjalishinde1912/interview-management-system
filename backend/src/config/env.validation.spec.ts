import 'reflect-metadata';
import { validateEnv } from './env.validation';

const base = {
  DATABASE_URL: 'postgresql://x',
  SESSION_SECRET: 'x'.repeat(32),
  ACTION_TOKEN_SECRET: 'y'.repeat(32),
};

describe('validateEnv', () => {
  it('reads AUTH_DEV_LOGIN as a real boolean', () => {
    expect(validateEnv({ ...base, AUTH_DEV_LOGIN: 'true' }).AUTH_DEV_LOGIN).toBe(true);
    expect(validateEnv({ ...base, AUTH_DEV_LOGIN: 'false' }).AUTH_DEV_LOGIN).toBe(false);
    expect(validateEnv(base).AUTH_DEV_LOGIN).toBe(false);
  });

  it('refuses dev login in production', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production', AUTH_DEV_LOGIN: 'true' })).toThrow(
      /AUTH_DEV_LOGIN must not be enabled in production/,
    );
  });
});
