-- CreateEnum
CREATE TYPE "VisagismoTryOnStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "VisagismoTryOnJob" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "styleId" TEXT NOT NULL,
    "provider" VARCHAR(16) NOT NULL DEFAULT 'mock',
    "status" "VisagismoTryOnStatus" NOT NULL DEFAULT 'QUEUED',
    "faceImageUrl" TEXT NOT NULL,
    "referenceImageUrl" TEXT NOT NULL,
    "resultImageUrl" TEXT,
    "errorMessage" VARCHAR(500),
    "externalJobId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VisagismoTryOnJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisagismoTryOnJob_status_createdAt_idx" ON "VisagismoTryOnJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "VisagismoTryOnJob_sessionId_createdAt_idx" ON "VisagismoTryOnJob"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "VisagismoTryOnJob_organizationId_createdAt_idx" ON "VisagismoTryOnJob"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "VisagismoTryOnJob" ADD CONSTRAINT "VisagismoTryOnJob_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoTryOnJob" ADD CONSTRAINT "VisagismoTryOnJob_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "VisagismoSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoTryOnJob" ADD CONSTRAINT "VisagismoTryOnJob_styleId_fkey" FOREIGN KEY ("styleId") REFERENCES "VisagismoStyle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
