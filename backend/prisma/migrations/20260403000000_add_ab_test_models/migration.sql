-- CreateTable
CREATE TABLE "ab_cohorts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ab_cohorts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ab_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "opportunity_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ab_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ab_cohorts_user_id_key" ON "ab_cohorts"("user_id");

-- CreateIndex
CREATE INDEX "ab_events_variant_event_type_created_at_idx" ON "ab_events"("variant", "event_type", "created_at");

-- CreateIndex
CREATE INDEX "ab_events_user_id_created_at_idx" ON "ab_events"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "ab_cohorts" ADD CONSTRAINT "ab_cohorts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
