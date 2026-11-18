-- AlterTable: crashes (checkpoint respawns) per run. Default 0 keeps every existing run valid.
ALTER TABLE "runs" ADD COLUMN     "crashes" INTEGER NOT NULL DEFAULT 0;
