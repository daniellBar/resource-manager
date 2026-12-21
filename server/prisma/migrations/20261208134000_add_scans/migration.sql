-- CreateEnum
CREATE TYPE "ScanStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'SUCCEEDED', 'FAILED');

-- AlterTable
ALTER TABLE "resources" ADD COLUMN     "last_scanned_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "scans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "resource_id" TEXT NOT NULL,
    "status" "ScanStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "issues_found" INTEGER,
    "failure_reason" TEXT,

    CONSTRAINT "scans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "scans_resource_id_created_at_idx" ON "scans"("resource_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "scans" ADD CONSTRAINT "scans_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Manual SQL: at most one active scan per resource.
--
-- Prisma cannot declare partial indexes, so this index is intentionally not in
-- schema.prisma. It is part of this migration and must be kept when new
-- migrations are generated (see the "Database" section of server/README.md).
-- Because it only contains active rows, it also serves "list active scans" and
-- "find the active scan of a resource" lookups.
CREATE UNIQUE INDEX "scans_one_active_per_resource_key"
ON "scans" ("resource_id")
WHERE "status" IN ('PENDING', 'IN_PROGRESS');
