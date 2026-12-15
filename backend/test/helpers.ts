import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient, Role } from '@prisma/client';
import type { App } from 'supertest/types';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

export const prisma = new PrismaClient();

/** Positions the e2e tests sign in with, mapped to roles in the test database. */
export const POSITIONS: Record<Role, string> = {
  SECURITY: 'e2e security',
  INTERVIEWER: 'e2e interviewer',
  HR: 'e2e hr',
  ADMIN: 'e2e admin',
};

export async function createApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return app;
}

/** Empties every table the tests write to, children first. Settings and mappings are re-seeded. */
export async function resetDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.visitEvent.deleteMany(),
    prisma.interviewPanelist.deleteMany(),
    prisma.interview.deleteMany(),
    prisma.walkInRequest.deleteMany(),
    prisma.visit.deleteMany(),
    prisma.candidate.deleteMany(),
    prisma.interviewer.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.session.deleteMany(),
    prisma.user.deleteMany(),
    prisma.roleMapping.deleteMany(),
    prisma.setting.deleteMany(),
  ]);
  await prisma.roleMapping.createMany({
    data: Object.entries(POSITIONS).map(([role, position]) => ({ role: role as Role, position })),
  });
}

/** Signs in through dev login and returns the session cookie for `.set('Cookie', ...)`. */
export async function signIn(app: INestApplication<App>, role: Role, email = `${role.toLowerCase()}@e2e.test`): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/dev-login')
    .send({ email, name: `E2E ${role}`, position: POSITIONS[role] })
    .expect(201);
  const cookies = res.get('Set-Cookie') ?? [];
  return cookies.map((c) => c.split(';')[0]).join('; ');
}
