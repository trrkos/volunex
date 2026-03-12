-- AlterTable
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "value" JSONB;
