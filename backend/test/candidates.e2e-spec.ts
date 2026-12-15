import type { INestApplication } from '@nestjs/common';
import { Role, VisitStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createApp, prisma, resetDatabase, signIn } from './helpers';

/** Feature 02 acceptance criteria (docs/features/02-candidates.md, section 9) against a real database. */
describe('Candidates (e2e)', () => {
  let app: INestApplication<App>;
  let hr: string;
  let security: string;
  let interviewer: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
  });

  beforeEach(async () => {
    await resetDatabase();
    hr = await signIn(app, Role.HR);
    security = await signIn(app, Role.SECURITY);
    interviewer = await signIn(app, Role.INTERVIEWER);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  const createCandidate = (body: Record<string, unknown> = {}) =>
    http()
      .post('/api/candidates')
      .set('Cookie', hr)
      .send({ fullName: 'Asha Rao', phone: '98765 43210', positionApplied: 'Backend Engineer', ...body });

  /** A visit on `date` with one round, optionally with the e2e interviewer on its panel. */
  async function addVisit(candidateId: string, opts: { assignInterviewer?: boolean; status?: VisitStatus } = {}) {
    const start = new Date('2026-12-15T05:30:00Z');
    const visit = await prisma.visit.create({
      data: {
        candidateId,
        scheduledDate: new Date('2026-12-15'),
        status: opts.status ?? VisitStatus.COMPLETED,
        entryAt: new Date('2026-12-15T05:20:00Z'),
        exitAt: new Date('2026-12-15T07:10:00Z'),
        qrToken: randomUUID(),
        interviews: {
          create: {
            roundNumber: 1,
            title: 'Technical',
            scheduledStartAt: start,
            durationMinutes: 60,
            scheduledEndAt: new Date(start.getTime() + 3_600_000),
            expectedStartAt: start,
            expectedEndAt: new Date(start.getTime() + 3_600_000),
          },
        },
      },
      include: { interviews: true },
    });
    if (opts.assignInterviewer) {
      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'interviewer@e2e.test' } });
      const iv = await prisma.interviewer.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
      await prisma.interviewPanelist.create({
        data: { interviewId: visit.interviews[0].id, interviewerId: iv.id, isLead: true },
      });
    }
    return visit;
  }

  it('HR creates a candidate with only the required fields; the phone is stored in E.164', async () => {
    const res = await createCandidate().expect(201);
    expect(res.body.candidate).toMatchObject({ fullName: 'Asha Rao', phone: '+919876543210', email: null });
    expect(res.body.duplicates).toEqual([]);
  });

  it('finds a candidate by part of the name or by the last 4 digits of the phone', async () => {
    const { body } = await createCandidate().expect(201);
    await createCandidate({ fullName: 'Vikram Shah', phone: '+91 91234 50000' }).expect(201);

    const byName = await http().get('/api/candidates?search=sha%20r').set('Cookie', hr).expect(200);
    expect(byName.body.items.map((c: { id: string }) => c.id)).toEqual([body.candidate.id]);

    const byPhone = await http().get('/api/candidates?search=3210').set('Cookie', hr).expect(200);
    expect(byPhone.body).toMatchObject({ total: 1, items: [{ id: body.candidate.id }] });
  });

  it('rejects an ID number longer than 4 characters and an unknown ID type', async () => {
    const long = await createCandidate({ idProofType: 'AADHAAR', idProofLast4: '123412341234' }).expect(400);
    expect(JSON.stringify(long.body)).toMatch(/last 4/);
    await createCandidate({ idProofType: 'RATION_CARD', idProofLast4: '1234' }).expect(400);
    await createCandidate({ idProofType: 'PAN', idProofLast4: '234f' }).expect(201);
  });

  it('warns about a duplicate phone but still creates the candidate', async () => {
    const first = await createCandidate().expect(201);
    const second = await createCandidate({ fullName: 'Asha R.', phone: '+919876543210' }).expect(201);
    expect(second.body.duplicates).toEqual([
      expect.objectContaining({ id: first.body.candidate.id, matchedOn: ['phone'] }),
    ]);
  });

  it('the profile shows each visit with entry and exit times', async () => {
    const { body } = await createCandidate().expect(201);
    await addVisit(body.candidate.id);
    const res = await http().get(`/api/candidates/${body.candidate.id}`).set('Cookie', hr).expect(200);
    expect(res.body.visits).toEqual([
      expect.objectContaining({ entryAt: '2026-12-15T05:20:00.000Z', exitAt: '2026-12-15T07:10:00.000Z' }),
    ]);
    expect(res.body.latestVisitStatus).toBe('COMPLETED');
  });

  it('an interviewer cannot open a candidate who is not assigned to them (403)', async () => {
    const { body } = await createCandidate().expect(201);
    await addVisit(body.candidate.id);
    await http().get(`/api/candidates/${body.candidate.id}`).set('Cookie', interviewer).expect(403);
    const list = await http().get('/api/candidates').set('Cookie', interviewer).expect(200);
    expect(list.body.total).toBe(0);
  });

  it('an assigned interviewer sees the candidate read-only with the phone masked', async () => {
    const { body } = await createCandidate().expect(201);
    await addVisit(body.candidate.id, { assignInterviewer: true });
    const res = await http().get(`/api/candidates/${body.candidate.id}`).set('Cookie', interviewer).expect(200);
    expect(res.body).toMatchObject({ restricted: true, phone: '+91 ••••••3210', idProofLast4: null });
    await http().patch(`/api/candidates/${body.candidate.id}`).set('Cookie', interviewer).send({ notes: 'x' }).expect(403);
  });

  it('security cannot use the candidates screen', async () => {
    await http().get('/api/candidates').set('Cookie', security).expect(403);
  });

  it('archiving is refused while a visit is expected, and hides the candidate from lists once done', async () => {
    const { body } = await createCandidate().expect(201);
    const visit = await addVisit(body.candidate.id, { status: VisitStatus.EXPECTED });
    await http().post(`/api/candidates/${body.candidate.id}/archive`).set('Cookie', hr).expect(409);

    await prisma.visit.update({ where: { id: visit.id }, data: { status: VisitStatus.COMPLETED } });
    await http().post(`/api/candidates/${body.candidate.id}/archive`).set('Cookie', hr).expect(200);
    const list = await http().get('/api/candidates').set('Cookie', hr).expect(200);
    expect(list.body.total).toBe(0);
    const archived = await http().get('/api/candidates?archived=true').set('Cookie', hr).expect(200);
    expect(archived.body.total).toBe(1);
  });

  it('uploads a photo privately and refuses a file that is not really an image', async () => {
    const { body } = await createCandidate().expect(201);
    const id = body.candidate.id as string;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

    await http()
      .post(`/api/candidates/${id}/files`)
      .set('Cookie', hr)
      .field('kind', 'photo')
      .attach('file', Buffer.from('MZ fake exe'), { filename: 'face.png', contentType: 'image/png' })
      .expect(415);

    const up = await http()
      .post(`/api/candidates/${id}/files`)
      .set('Cookie', hr)
      .field('kind', 'photo')
      .attach('file', png, { filename: 'face.png', contentType: 'image/png' })
      .expect(201);
    expect(up.body.hasPhoto).toBe(true);

    const file = await http().get(`/api/candidates/${id}/files/photo`).set('Cookie', hr).expect(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.headers['cache-control']).toBe('private, no-store');
    await http().get(`/api/candidates/${id}/files/photo`).set('Cookie', interviewer).expect(403);
    await http().get(`/api/candidates/${id}/files/photo`).expect(401);
  });
});
