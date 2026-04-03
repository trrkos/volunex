-- AlterTable: add mentor fields to users
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_mentor" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mentor_since" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mentor_bio" TEXT;

-- CreateTable: mentorships
CREATE TABLE "mentorships" (
    "id" TEXT NOT NULL,
    "mentor_id" TEXT NOT NULL,
    "mentee_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "mentorships_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mentorships_mentor_id_mentee_id_key" ON "mentorships"("mentor_id", "mentee_id");
CREATE INDEX "mentorships_mentor_id_idx" ON "mentorships"("mentor_id");
CREATE INDEX "mentorships_mentee_id_idx" ON "mentorships"("mentee_id");
CREATE INDEX "mentorships_status_idx" ON "mentorships"("status");

-- AddForeignKey
ALTER TABLE "mentorships" ADD CONSTRAINT "mentorships_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "mentorships" ADD CONSTRAINT "mentorships_mentee_id_fkey" FOREIGN KEY ("mentee_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
