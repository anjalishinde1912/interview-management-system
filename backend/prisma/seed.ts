import { Prisma, PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

// Example position → role mappings (feature 01). Replace with the real job titles
// from the identity provider once IT confirms which field holds the position.
// Positions are stored normalised: lower case, single spaces.
const roleMappings: { position: string; role: Role }[] = [
  { position: 'security officer', role: Role.SECURITY },
  { position: 'hr executive', role: Role.HR },
  { position: 'system administrator', role: Role.ADMIN },
];

// Defaults from the feature docs; editable later by ADMIN.
const settings: { key: string; value: Prisma.InputJsonValue }[] = [
  { key: 'auth.idleTimeoutMinutes', value: { SECURITY: 15, default: 480 } },
  { key: 'candidates.idProofTypes', value: ['AADHAAR', 'PAN', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID'] },
  {
    key: 'files.limits',
    value: {
      resume: { maxBytes: 5 * 1024 * 1024, types: ['pdf', 'docx', 'doc'] },
      photo: { maxBytes: 2 * 1024 * 1024, types: ['jpeg', 'png', 'webp'] },
    },
  },
  {
    key: 'notifications.officeHours',
    value: { days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], start: '09:00', end: '19:00' },
  },
  { key: 'notifications.batchWindowMinutes', value: 5 },
  { key: 'interviews.roundDurationMinutes', value: { min: 15, max: 240 } },
  { key: 'monitoring.overdueGraceMinutes', value: 0 },
  { key: 'extensions.maxPerRound', value: 2 },
  { key: 'extensions.maxMinutes', value: 60 },
  { key: 'extensions.maxEarlyAdjustments', value: 1 },
];

async function main() {
  for (const m of roleMappings) {
    await prisma.roleMapping.upsert({
      where: { position: m.position },
      update: { role: m.role },
      create: m,
    });
  }
  for (const s of settings) {
    await prisma.setting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }
  console.log(`Seeded ${roleMappings.length} role mappings and ${settings.length} settings.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
