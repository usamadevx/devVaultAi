-- AlterTable
ALTER TABLE "Notes" ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
