-- CreateEnum
CREATE TYPE "VisagismoPhotoAngle" AS ENUM ('FRONT', 'PROFILE_L', 'PROFILE_R', 'THREE_QUARTER');

-- CreateTable
CREATE TABLE "VisagismoStyle" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "serviceId" TEXT,
    "referenceImageUrl" TEXT,
    "overlayImageUrl" TEXT NOT NULL,
    "suitableFaceShapes" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VisagismoStyle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisagismoSession" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "phoneKey" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "notes" VARCHAR(500),
    "faceShape" VARCHAR(16) NOT NULL DEFAULT 'unknown',
    "consentAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VisagismoSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisagismoPhoto" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "angle" "VisagismoPhotoAngle" NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "publicId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisagismoPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisagismoComparison" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "styleAId" TEXT NOT NULL,
    "styleBId" TEXT NOT NULL,
    "resultImageUrl" TEXT,
    "chosenStyleId" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisagismoComparison_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisagismoStyle_organizationId_isActive_idx" ON "VisagismoStyle"("organizationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "VisagismoStyle_organizationId_slug_key" ON "VisagismoStyle"("organizationId", "slug");

-- CreateIndex
CREATE INDEX "VisagismoSession_organizationId_createdAt_idx" ON "VisagismoSession"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "VisagismoSession_organizationId_phoneKey_idx" ON "VisagismoSession"("organizationId", "phoneKey");

-- CreateIndex
CREATE INDEX "VisagismoPhoto_sessionId_angle_idx" ON "VisagismoPhoto"("sessionId", "angle");

-- CreateIndex
CREATE INDEX "VisagismoComparison_sessionId_idx" ON "VisagismoComparison"("sessionId");

-- AddForeignKey
ALTER TABLE "VisagismoStyle" ADD CONSTRAINT "VisagismoStyle_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoSession" ADD CONSTRAINT "VisagismoSession_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoPhoto" ADD CONSTRAINT "VisagismoPhoto_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "VisagismoSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoComparison" ADD CONSTRAINT "VisagismoComparison_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "VisagismoSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoComparison" ADD CONSTRAINT "VisagismoComparison_styleAId_fkey" FOREIGN KEY ("styleAId") REFERENCES "VisagismoStyle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoComparison" ADD CONSTRAINT "VisagismoComparison_styleBId_fkey" FOREIGN KEY ("styleBId") REFERENCES "VisagismoStyle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisagismoComparison" ADD CONSTRAINT "VisagismoComparison_chosenStyleId_fkey" FOREIGN KEY ("chosenStyleId") REFERENCES "VisagismoStyle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
