import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { testDatabaseUrl } from './e2e-env';

/** Creates the test database if needed and applies every migration, once per e2e run. */
export default function globalSetup(): void {
  execSync('npx prisma migrate deploy', {
    cwd: join(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: 'inherit',
  });
}
