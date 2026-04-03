-- Add isVerified, verifiedAt, avgRating, reviewCount to organizations
ALTER TABLE "organizations"
  ADD COLUMN IF NOT EXISTS "is_verified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "avg_rating" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "review_count" INTEGER NOT NULL DEFAULT 0;

-- Add OPPORTUNITY value to ReviewTargetType enum
ALTER TYPE "ReviewTargetType" ADD VALUE IF NOT EXISTS 'OPPORTUNITY';
