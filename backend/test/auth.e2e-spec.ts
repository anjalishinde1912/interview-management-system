import type { INestApplication } from '@nestjs/common';
import { Role } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createApp, prisma, resetDatabase, signIn } from './helpers';

/** Feature 01 guard behaviour end to end (docs/features/01-auth.md). */
describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
  });

  beforeEach(() => resetDatabase());

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('returns 401 without a session and 200 with one', async () => {
    await http().get('/api/auth/me').expect(401);
    const hr = await signIn(app, Role.HR);
    const me = await http().get('/api/auth/me').set('Cookie', hr).expect(200);
    expect(me.body).toMatchObject({ role: 'HR' });
  });

  it('gives a user whose position maps to no role "No access yet" (403)', async () => {
    const res = await http()
      .post('/api/auth/dev-login')
      .send({ email: 'nobody@e2e.test', name: 'Nobody', position: 'Chief Taster' })
      .expect(201);
    const cookie = (res.get('Set-Cookie') ?? []).map((c) => c.split(';')[0]).join('; ');
    expect(res.body.role).toBeNull();
    await http().get('/api/candidates').set('Cookie', cookie).expect(403);
  });

  it('refuses admin routes to non-admins and signs out on logout', async () => {
    const hr = await signIn(app, Role.HR);
    await http().get('/api/users').set('Cookie', hr).expect(403);
    await http().post('/api/auth/logout').set('Cookie', hr).expect(204);
    await http().get('/api/auth/me').set('Cookie', hr).expect(401);
  });
});
