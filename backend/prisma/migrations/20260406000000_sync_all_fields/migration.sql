-- CreateEnum
CREATE TYPE "DNAType" AS ENUM ('LEADER', 'EXECUTOR', 'CREATOR', 'ORGANIZER', 'MEDIATOR');

-- CreateEnum
CREATE TYPE "CrisisStatus" AS ENUM ('ACTIVE', 'RESOLVED', 'CANCELLED', 'STANDBY');

-- CreateEnum
CREATE TYPE "CrisisSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "MissionStatus" AS ENUM ('PLANNING', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'CRISIS_ALERT';
ALTER TYPE "NotificationType" ADD VALUE 'MISSION_UPDATE';
ALTER TYPE "NotificationType" ADD VALUE 'DNA_RESULT_READY';

-- DropForeignKey
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_author_id_fkey";

-- DropForeignKey
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_opportunity_id_fkey";

-- AlterTable
ALTER TABLE "opportunities" ADD COLUMN     "form_schema" JSONB;

-- AlterTable
ALTER TABLE "reviews" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "current_streak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "geo_lat" DECIMAL(10,7),
ADD COLUMN     "geo_lng" DECIMAL(10,7),
ADD COLUMN     "last_streak_activity_at" TIMESTAMP(3),
ADD COLUMN     "longest_streak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "streak_freeze_used" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "streak_history" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "hours_logged" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "activity_type" TEXT NOT NULL,
    "streak_day" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "streak_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "volunteer_skills" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "skill_name" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "projects_done" INTEGER NOT NULL DEFAULT 0,
    "last_used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "volunteer_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "volunteer_dna" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "dna_type" "DNAType" NOT NULL,
    "leader_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "executor_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "creator_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "organizer_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "mediator_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "answers" JSONB NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "volunteer_dna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crises" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" "CrisisSeverity" NOT NULL,
    "status" "CrisisStatus" NOT NULL DEFAULT 'ACTIVE',
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "address" TEXT,
    "radius_km" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "organization_id" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "needed_count" INTEGER NOT NULL DEFAULT 10,
    "required_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crisis_volunteers" (
    "id" TEXT NOT NULL,
    "crisis_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "responded_at" TIMESTAMP(3),
    "arrived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crisis_volunteers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "missions" (
    "id" TEXT NOT NULL,
    "crisis_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "MissionStatus" NOT NULL DEFAULT 'PLANNING',
    "ai_debrief" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "missions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mission_tasks" (
    "id" TEXT NOT NULL,
    "mission_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "assigned_to" TEXT,
    "required_dna" "DNAType",
    "priority" INTEGER NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mission_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mission_volunteers" (
    "id" TEXT NOT NULL,
    "mission_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" TEXT,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mission_volunteers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Story" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "imageUrl" TEXT,
    "images" TEXT[],
    "opportunityId" TEXT,
    "taggedUserIds" TEXT[],
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Story_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "streak_history_user_id_date_idx" ON "streak_history"("user_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "streak_history_user_id_date_key" ON "streak_history"("user_id", "date");

-- CreateIndex
CREATE INDEX "volunteer_skills_user_id_idx" ON "volunteer_skills"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_skills_user_id_skill_name_key" ON "volunteer_skills"("user_id", "skill_name");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_dna_user_id_key" ON "volunteer_dna"("user_id");

-- CreateIndex
CREATE INDEX "crises_status_idx" ON "crises"("status");

-- CreateIndex
CREATE INDEX "crises_severity_status_idx" ON "crises"("severity", "status");

-- CreateIndex
CREATE INDEX "crises_organization_id_idx" ON "crises"("organization_id");

-- CreateIndex
CREATE INDEX "crisis_volunteers_crisis_id_idx" ON "crisis_volunteers"("crisis_id");

-- CreateIndex
CREATE INDEX "crisis_volunteers_user_id_idx" ON "crisis_volunteers"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "crisis_volunteers_crisis_id_user_id_key" ON "crisis_volunteers"("crisis_id", "user_id");

-- CreateIndex
CREATE INDEX "missions_crisis_id_idx" ON "missions"("crisis_id");

-- CreateIndex
CREATE INDEX "missions_status_idx" ON "missions"("status");

-- CreateIndex
CREATE INDEX "mission_tasks_mission_id_idx" ON "mission_tasks"("mission_id");

-- CreateIndex
CREATE INDEX "mission_tasks_status_idx" ON "mission_tasks"("status");

-- CreateIndex
CREATE INDEX "mission_volunteers_mission_id_idx" ON "mission_volunteers"("mission_id");

-- CreateIndex
CREATE INDEX "mission_volunteers_user_id_idx" ON "mission_volunteers"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "mission_volunteers_mission_id_user_id_key" ON "mission_volunteers"("mission_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_author_id_opportunity_id_key" ON "reviews"("author_id", "opportunity_id");

-- AddForeignKey
ALTER TABLE "streak_history" ADD CONSTRAINT "streak_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_skills" ADD CONSTRAINT "volunteer_skills_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_dna" ADD CONSTRAINT "volunteer_dna_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_volunteers" ADD CONSTRAINT "crisis_volunteers_crisis_id_fkey" FOREIGN KEY ("crisis_id") REFERENCES "crises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_volunteers" ADD CONSTRAINT "crisis_volunteers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions" ADD CONSTRAINT "missions_crisis_id_fkey" FOREIGN KEY ("crisis_id") REFERENCES "crises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_tasks" ADD CONSTRAINT "mission_tasks_mission_id_fkey" FOREIGN KEY ("mission_id") REFERENCES "missions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_volunteers" ADD CONSTRAINT "mission_volunteers_mission_id_fkey" FOREIGN KEY ("mission_id") REFERENCES "missions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_volunteers" ADD CONSTRAINT "mission_volunteers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
