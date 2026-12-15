-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateIndex
CREATE INDEX "Candidate_fullName_idx" ON "Candidate" USING GIN ("fullName" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Candidate_isArchived_updatedAt_idx" ON "Candidate"("isArchived", "updatedAt");
