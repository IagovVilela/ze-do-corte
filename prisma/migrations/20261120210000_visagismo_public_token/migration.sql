-- AlterTable
ALTER TABLE "VisagismoSession" ADD COLUMN "publicToken" TEXT;

-- Backfill existing rows
UPDATE "VisagismoSession" SET "publicToken" = md5(random()::text || id || clock_timestamp()::text) WHERE "publicToken" IS NULL;

-- Enforce NOT NULL + unique
ALTER TABLE "VisagismoSession" ALTER COLUMN "publicToken" SET NOT NULL;
CREATE UNIQUE INDEX "VisagismoSession_publicToken_key" ON "VisagismoSession"("publicToken");
