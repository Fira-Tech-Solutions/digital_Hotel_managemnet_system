-- CreateTable
CREATE TABLE IF NOT EXISTS "AgentSession" (
    "id" TEXT NOT NULL,
    "hotelId" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'PORTFOLIO',
    "language" TEXT NOT NULL DEFAULT 'en',
    "tableQrToken" TEXT,
    "lastPage" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AgentMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "richCards" JSONB,
    "uiActions" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AgentActionLog" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "hotelId" TEXT NOT NULL,
    "toolName" TEXT NOT NULL,
    "argsSnapshot" JSONB,
    "resultSummary" JSONB,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentActionLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AgentSession_hotelId_createdAt_idx" ON "AgentSession"("hotelId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AgentMessage_sessionId_createdAt_idx" ON "AgentMessage"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AgentActionLog_sessionId_createdAt_idx" ON "AgentActionLog"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AgentActionLog_hotelId_toolName_idx" ON "AgentActionLog"("hotelId", "toolName");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AgentMessage_sessionId_fkey') THEN
    ALTER TABLE "AgentMessage" ADD CONSTRAINT "AgentMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AgentSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AgentActionLog_sessionId_fkey') THEN
    ALTER TABLE "AgentActionLog" ADD CONSTRAINT "AgentActionLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AgentSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
