-- Deep Space Run (endless mode): one row of bests per player, and a ledger reason for the
-- coins its accepted runs bank (capped per UTC day, see docs/DEEP-SPACE-RUN.md).
-- AlterEnum
ALTER TYPE "wallet_transaction_reason" ADD VALUE 'ENDLESS_RUN';

-- CreateTable
CREATE TABLE "endless_bests" (
    "user_id" UUID NOT NULL,
    "best_score" INTEGER NOT NULL,
    "best_distance_m" INTEGER NOT NULL,
    "furthest_zone" INTEGER NOT NULL,
    "runs" INTEGER NOT NULL,
    "best_score_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "endless_bests_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE INDEX "endless_bests_best_score_best_score_at_idx" ON "endless_bests"("best_score" DESC, "best_score_at");

-- AddForeignKey
ALTER TABLE "endless_bests" ADD CONSTRAINT "endless_bests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
