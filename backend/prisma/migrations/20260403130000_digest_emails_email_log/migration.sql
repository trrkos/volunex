-- Application lifecycle for digest emails
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "completed_at" TIMESTAMP(3);
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "thank_you_sent" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "review_request_sent" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "applications_completed_at_thank_you_sent_idx" ON "applications" ("completed_at", "thank_you_sent");
CREATE INDEX IF NOT EXISTS "applications_completed_at_review_request_sent_idx" ON "applications" ("completed_at", "review_request_sent");

-- Dedup log for outbound emails
CREATE TABLE IF NOT EXISTS "email_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "reference_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "email_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "email_logs_user_id_type_reference_id_key" ON "email_logs"("user_id", "type", "reference_id");
CREATE INDEX IF NOT EXISTS "email_logs_user_id_idx" ON "email_logs"("user_id");
ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
