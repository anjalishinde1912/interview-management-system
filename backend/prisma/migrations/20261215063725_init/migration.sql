-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SECURITY', 'INTERVIEWER', 'HR', 'ADMIN');

-- CreateEnum
CREATE TYPE "RoleSource" AS ENUM ('MAPPED', 'OVERRIDE');

-- CreateEnum
CREATE TYPE "IdProofType" AS ENUM ('AADHAAR', 'PAN', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('EXPECTED', 'IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED');

-- CreateEnum
CREATE TYPE "VisitOutcome" AS ENUM ('COMPLETED', 'VISITED_NOT_COMPLETED', 'PENDING_CONFIRMATION', 'NO_SHOW', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WalkInStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "InterviewStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'AWAITING_CONFIRMATION', 'COMPLETED', 'ENDED_EARLY', 'NOT_HELD', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "CompletionSource" AS ENUM ('INTERVIEWER', 'HR', 'EXIT');

-- CreateEnum
CREATE TYPE "ExtensionKind" AS ENUM ('FOLLOW_UP', 'EARLY');

-- CreateEnum
CREATE TYPE "ActionChannel" AS ENUM ('APP', 'EMAIL');

-- CreateEnum
CREATE TYPE "FollowUpResponse" AS ENUM ('ONGOING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ActionTokenAction" AS ENUM ('EXTEND_30', 'EXTEND_60', 'COMPLETE', 'CONFIRM_COMPLETED', 'CONFIRM_LEFT_EARLY');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('CANDIDATE_ARRIVED', 'ARRIVAL_CANCELLED', 'WALK_IN_REQUEST', 'WALK_IN_DECIDED', 'NEXT_ROUND_READY', 'ROUNDS_SHIFTED', 'OVERDUE_FIRST', 'OVERDUE_SECOND', 'CONFIRM_ROUND_OUTCOME', 'INTERVIEW_COMPLETED', 'END_OF_DAY_STILL_INSIDE', 'INTERVIEWER_REASSIGNED', 'INTERVIEW_CANCELLED', 'ROUND_NOT_HELD', 'EXTENDED', 'EXTENSION_LIMIT_REACHED', 'ROUND_ENDED_EARLY');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL');

-- CreateEnum
CREATE TYPE "NotificationPriority" AS ENUM ('URGENT', 'NORMAL');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'HELD', 'SENT', 'FAILED', 'DROPPED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "position" TEXT,
    "role" "Role",
    "roleSource" "RoleSource" NOT NULL DEFAULT 'MAPPED',
    "phone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleMapping" (
    "id" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RoleMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Interviewer" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "department" TEXT,
    "designation" TEXT,
    "deskLocation" TEXT,
    "phoneExtension" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Interviewer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candidate" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "positionApplied" TEXT NOT NULL,
    "idProofType" "IdProofType",
    "idProofLast4" VARCHAR(4),
    "photoUrl" TEXT,
    "resumeUrl" TEXT,
    "notes" TEXT,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Visit" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "scheduledDate" DATE NOT NULL,
    "status" "VisitStatus" NOT NULL DEFAULT 'EXPECTED',
    "entryAt" TIMESTAMPTZ(3),
    "exitAt" TIMESTAMPTZ(3),
    "markedInById" TEXT,
    "markedOutById" TEXT,
    "lateByMinutes" INTEGER,
    "visitorCardNo" TEXT,
    "qrToken" TEXT NOT NULL,
    "cardReturned" BOOLEAN,
    "exitEnteredManually" BOOLEAN NOT NULL DEFAULT false,
    "exitRecordedAt" TIMESTAMPTZ(3),
    "outcome" "VisitOutcome",
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Visit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalkInRequest" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "idProofType" "IdProofType" NOT NULL,
    "idProofLast4" VARCHAR(4) NOT NULL,
    "purpose" TEXT NOT NULL,
    "photoUrl" TEXT,
    "status" "WalkInStatus" NOT NULL DEFAULT 'PENDING',
    "requestedById" TEXT NOT NULL,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMPTZ(3),
    "reason" TEXT,
    "visitId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WalkInRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Interview" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "scheduledStartAt" TIMESTAMPTZ(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "scheduledEndAt" TIMESTAMPTZ(3) NOT NULL,
    "expectedStartAt" TIMESTAMPTZ(3) NOT NULL,
    "expectedEndAt" TIMESTAMPTZ(3) NOT NULL,
    "shiftMinutes" INTEGER NOT NULL DEFAULT 0,
    "extensionCount" INTEGER NOT NULL DEFAULT 0,
    "status" "InterviewStatus" NOT NULL DEFAULT 'SCHEDULED',
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "completedById" TEXT,
    "completionSource" "CompletionSource",
    "calendarEventId" TEXT,
    "wasOverdue" BOOLEAN NOT NULL DEFAULT false,
    "maxOverdueMinutes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Interview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewPanelist" (
    "interviewId" TEXT NOT NULL,
    "interviewerId" TEXT NOT NULL,
    "isLead" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "InterviewPanelist_pkey" PRIMARY KEY ("interviewId","interviewerId")
);

-- CreateTable
CREATE TABLE "Extension" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "kind" "ExtensionKind" NOT NULL,
    "sequence" INTEGER,
    "previousEndAt" TIMESTAMPTZ(3) NOT NULL,
    "newEndAt" TIMESTAMPTZ(3) NOT NULL,
    "minutesAdded" INTEGER NOT NULL,
    "reason" TEXT,
    "extendedById" TEXT NOT NULL,
    "onBehalfOfId" TEXT,
    "channel" "ActionChannel" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Extension_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUp" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "forExpectedEndAt" TIMESTAMPTZ(3) NOT NULL,
    "firstNotifiedAt" TIMESTAMPTZ(3) NOT NULL,
    "secondNotifiedAt" TIMESTAMPTZ(3),
    "response" "FollowUpResponse",
    "respondedAt" TIMESTAMPTZ(3),
    "respondedById" TEXT,
    "onBehalfOfId" TEXT,

    CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "recipientUserId" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "followUpId" TEXT,
    "action" "ActionTokenAction" NOT NULL,
    "forExpectedEndAt" TIMESTAMPTZ(3) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "usedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActionToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "priority" "NotificationPriority" NOT NULL,
    "recipientUserId" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "payload" JSONB NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "sentAt" TIMESTAMPTZ(3),
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisitEvent" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "actorUserId" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data" JSONB,

    CONSTRAINT "VisitEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyStats" (
    "month" TEXT NOT NULL,
    "metrics" JSONB NOT NULL,
    "perInterviewer" JSONB NOT NULL,
    "calculatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MonthlyStats_pkey" PRIMARY KEY ("month")
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "RoleMapping_position_key" ON "RoleMapping"("position");

-- CreateIndex
CREATE UNIQUE INDEX "Interviewer_userId_key" ON "Interviewer"("userId");

-- CreateIndex
CREATE INDEX "Candidate_phone_idx" ON "Candidate"("phone");

-- CreateIndex
CREATE INDEX "Candidate_email_idx" ON "Candidate"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Visit_qrToken_key" ON "Visit"("qrToken");

-- CreateIndex
CREATE INDEX "Visit_scheduledDate_status_idx" ON "Visit"("scheduledDate", "status");

-- CreateIndex
CREATE INDEX "Visit_candidateId_idx" ON "Visit"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "WalkInRequest_visitId_key" ON "WalkInRequest"("visitId");

-- CreateIndex
CREATE INDEX "WalkInRequest_status_idx" ON "WalkInRequest"("status");

-- CreateIndex
CREATE INDEX "Interview_status_expectedEndAt_idx" ON "Interview"("status", "expectedEndAt");

-- CreateIndex
CREATE UNIQUE INDEX "Interview_visitId_roundNumber_key" ON "Interview"("visitId", "roundNumber");

-- CreateIndex
CREATE INDEX "InterviewPanelist_interviewerId_idx" ON "InterviewPanelist"("interviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "Extension_interviewId_kind_sequence_key" ON "Extension"("interviewId", "kind", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "FollowUp_interviewId_forExpectedEndAt_key" ON "FollowUp"("interviewId", "forExpectedEndAt");

-- CreateIndex
CREATE UNIQUE INDEX "ActionToken_tokenHash_key" ON "ActionToken"("tokenHash");

-- CreateIndex
CREATE INDEX "Notification_recipientUserId_readAt_idx" ON "Notification"("recipientUserId", "readAt");

-- CreateIndex
CREATE INDEX "Notification_status_idx" ON "Notification"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_dedupeKey_recipientUserId_channel_key" ON "Notification"("dedupeKey", "recipientUserId", "channel");

-- CreateIndex
CREATE INDEX "VisitEvent_visitId_at_idx" ON "VisitEvent"("visitId", "at");

-- AddForeignKey
ALTER TABLE "Interviewer" ADD CONSTRAINT "Interviewer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_markedInById_fkey" FOREIGN KEY ("markedInById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_markedOutById_fkey" FOREIGN KEY ("markedOutById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalkInRequest" ADD CONSTRAINT "WalkInRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalkInRequest" ADD CONSTRAINT "WalkInRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalkInRequest" ADD CONSTRAINT "WalkInRequest_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewPanelist" ADD CONSTRAINT "InterviewPanelist_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewPanelist" ADD CONSTRAINT "InterviewPanelist_interviewerId_fkey" FOREIGN KEY ("interviewerId") REFERENCES "Interviewer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Extension" ADD CONSTRAINT "Extension_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Extension" ADD CONSTRAINT "Extension_extendedById_fkey" FOREIGN KEY ("extendedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Extension" ADD CONSTRAINT "Extension_onBehalfOfId_fkey" FOREIGN KEY ("onBehalfOfId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_respondedById_fkey" FOREIGN KEY ("respondedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_onBehalfOfId_fkey" FOREIGN KEY ("onBehalfOfId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionToken" ADD CONSTRAINT "ActionToken_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionToken" ADD CONSTRAINT "ActionToken_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionToken" ADD CONSTRAINT "ActionToken_followUpId_fkey" FOREIGN KEY ("followUpId") REFERENCES "FollowUp"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitEvent" ADD CONSTRAINT "VisitEvent_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitEvent" ADD CONSTRAINT "VisitEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
