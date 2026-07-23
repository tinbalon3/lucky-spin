-- CreateTable
CREATE TABLE "Spin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "messageId" TEXT,
    "title" TEXT NOT NULL,
    "reward" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "currentWinnerId" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" DATETIME NOT NULL,
    "endedAt" DATETIME
);

CREATE TABLE "Participant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "spinId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Participant_spinId_fkey" FOREIGN KEY ("spinId") REFERENCES "Spin" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Draw" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "spinId" TEXT NOT NULL,
    "winnerId" TEXT NOT NULL,
    "drawNumber" INTEGER NOT NULL,
    "drawnAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "triggeredBy" TEXT NOT NULL,
    "triggeredByUserId" TEXT,
    "candidateSnapshot" TEXT NOT NULL,
    CONSTRAINT "Draw_spinId_fkey" FOREIGN KEY ("spinId") REFERENCES "Spin" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Spin_messageId_key" ON "Spin"("messageId");
CREATE INDEX "Spin_guildId_channelId_status_idx" ON "Spin"("guildId", "channelId", "status");
CREATE INDEX "Spin_channelId_createdAt_idx" ON "Spin"("channelId", "createdAt");
CREATE UNIQUE INDEX "Participant_spinId_userId_key" ON "Participant"("spinId", "userId");
CREATE INDEX "Participant_spinId_joinedAt_idx" ON "Participant"("spinId", "joinedAt");
CREATE UNIQUE INDEX "Draw_spinId_drawNumber_key" ON "Draw"("spinId", "drawNumber");
CREATE INDEX "Draw_spinId_drawnAt_idx" ON "Draw"("spinId", "drawnAt");
