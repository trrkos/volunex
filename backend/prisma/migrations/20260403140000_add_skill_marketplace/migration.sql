-- CreateTable
CREATE TABLE "skill_offers" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "skill_name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "hours_avail" INTEGER NOT NULL,
    "remote" BOOLEAN NOT NULL DEFAULT true,
    "city" TEXT,
    "category" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skill_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skill_requests" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "offer_id" TEXT,
    "skill_name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "hours_needed" INTEGER NOT NULL,
    "deadline" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skill_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "skill_offers_user_id_idx" ON "skill_offers"("user_id");

-- CreateIndex
CREATE INDEX "skill_offers_skill_name_idx" ON "skill_offers"("skill_name");

-- CreateIndex
CREATE INDEX "skill_offers_is_active_category_idx" ON "skill_offers"("is_active", "category");

-- CreateIndex
CREATE INDEX "skill_requests_org_id_idx" ON "skill_requests"("org_id");

-- CreateIndex
CREATE INDEX "skill_requests_status_idx" ON "skill_requests"("status");

-- CreateIndex
CREATE INDEX "skill_requests_skill_name_idx" ON "skill_requests"("skill_name");

-- AddForeignKey
ALTER TABLE "skill_offers" ADD CONSTRAINT "skill_offers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_requests" ADD CONSTRAINT "skill_requests_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "skill_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
