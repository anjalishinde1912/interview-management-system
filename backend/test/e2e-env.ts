/**
 * Runs before every e2e test file (jest `setupFiles`), before any app code is imported.
 * Points the API at a separate test database so e2e runs never touch development data.
 */
import { join } from 'node:path';
import { tmpdir } from 'node:os';

try {
  process.loadEnvFile(join(__dirname, '..', '.env'));
} catch {
  // No .env: rely on the environment (CI).
}

export function testDatabaseUrl(): string {
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? '');
  if (!process.env.TEST_DATABASE_URL) url.pathname = '/ivm_test';
  return url.toString();
}

process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = 'test';
process.env.AUTH_DEV_LOGIN = 'true';
process.env.UPLOAD_DIR = join(tmpdir(), 'ivm-e2e-uploads');
