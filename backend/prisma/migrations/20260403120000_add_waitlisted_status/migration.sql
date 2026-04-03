-- Waitlist: WAITLISTED status and queue position on applications
ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'WAITLISTED';

ALTER TABLE "applications"
  ADD COLUMN IF NOT EXISTS "waitlist_position" INTEGER;
