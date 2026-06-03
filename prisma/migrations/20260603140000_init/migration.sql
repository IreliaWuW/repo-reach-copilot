-- Initial local SQLite schema for Repo Reach Copilot.

CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "owner" TEXT NOT NULL,
    "repoName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "githubUrl" TEXT NOT NULL,
    "description" TEXT,
    "primaryLanguage" TEXT,
    "stars" INTEGER NOT NULL DEFAULT 0,
    "forks" INTEGER NOT NULL DEFAULT 0,
    "openIssues" INTEGER NOT NULL DEFAULT 0,
    "lastPushedAt" DATETIME,
    "readmeExcerpt" TEXT,
    "stage" TEXT NOT NULL DEFAULT 'FOUND',
    "qualificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Signal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "score" INTEGER,
    "summary" TEXT NOT NULL,
    "evidence" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Signal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "QualificationRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "fitScore" INTEGER NOT NULL,
    "momentumScore" INTEGER NOT NULL,
    "painScore" INTEGER NOT NULL,
    "contactabilityScore" INTEGER NOT NULL,
    "respectRiskScore" INTEGER NOT NULL,
    "overallScore" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
    "summary" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QualificationRun_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "OutreachDraft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
    "recipientName" TEXT,
    "recipientEmail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OutreachDraft_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "OutreachEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "draftId" TEXT,
    "type" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OutreachEvent_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OutreachEvent_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "OutreachDraft" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Project_githubUrl_key" ON "Project"("githubUrl");
CREATE INDEX "Project_stage_idx" ON "Project"("stage");
CREATE INDEX "Project_qualificationStatus_idx" ON "Project"("qualificationStatus");
CREATE INDEX "Project_owner_repoName_idx" ON "Project"("owner", "repoName");

CREATE INDEX "Signal_projectId_idx" ON "Signal"("projectId");
CREATE INDEX "Signal_kind_idx" ON "Signal"("kind");

CREATE INDEX "QualificationRun_projectId_createdAt_idx" ON "QualificationRun"("projectId", "createdAt");
CREATE INDEX "QualificationRun_status_idx" ON "QualificationRun"("status");

CREATE INDEX "OutreachDraft_projectId_idx" ON "OutreachDraft"("projectId");
CREATE INDEX "OutreachDraft_status_idx" ON "OutreachDraft"("status");

CREATE INDEX "OutreachEvent_projectId_createdAt_idx" ON "OutreachEvent"("projectId", "createdAt");
CREATE INDEX "OutreachEvent_draftId_idx" ON "OutreachEvent"("draftId");
CREATE INDEX "OutreachEvent_type_idx" ON "OutreachEvent"("type");
