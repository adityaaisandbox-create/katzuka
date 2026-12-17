ALTER TYPE "TransaksiStatus" ADD VALUE IF NOT EXISTS 'partial';

ALTER TABLE "transaksi" ADD COLUMN IF NOT EXISTS "discrepancy" INTEGER;
ALTER TABLE "transaksi" ADD COLUMN IF NOT EXISTS "discrepancy_note" TEXT;
ALTER TABLE "transaksi" ADD COLUMN IF NOT EXISTS "paid_amount" INTEGER;

ALTER TABLE "transaksi_items" ADD COLUMN IF NOT EXISTS "override_price" INTEGER;
ALTER TABLE "transaksi_items" ADD COLUMN IF NOT EXISTS "discount_reason" TEXT;
ALTER TABLE "transaksi_items" ADD COLUMN IF NOT EXISTS "final_price" INTEGER;

UPDATE "transaksi_items"
SET "final_price" = COALESCE("override_price", "unit_price")
WHERE "final_price" IS NULL;

ALTER TABLE "transaksi_items" ALTER COLUMN "final_price" SET NOT NULL;