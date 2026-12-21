-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Criticality" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "Provider" AS ENUM ('aws', 'gcp', 'azure');

-- CreateEnum
CREATE TYPE "Environment" AS ENUM ('production', 'staging', 'development');

-- CreateTable
CREATE TABLE "resources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" "Provider" NOT NULL,
    "region" TEXT NOT NULL,
    "environment" "Environment" NOT NULL,
    "criticality" "Criticality" NOT NULL,
    "tags" TEXT[],
    "owner" TEXT NOT NULL,
    "open_issues" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "resources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "resources_provider_idx" ON "resources"("provider");

-- CreateIndex
CREATE INDEX "resources_environment_idx" ON "resources"("environment");

-- CreateIndex
CREATE INDEX "resources_criticality_idx" ON "resources"("criticality");
