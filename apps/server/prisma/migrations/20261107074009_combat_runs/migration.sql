-- AlterTable
ALTER TABLE "runs" ADD COLUMN     "destroyed_enemy_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "hits_taken" INTEGER NOT NULL DEFAULT 0;
