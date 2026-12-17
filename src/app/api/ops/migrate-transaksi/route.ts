import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// TEMPORARY ops endpoint - remove after the schema sync has been applied.
const OPS_TOKEN = "352a4902b99f8d255418691613143f8b479700530ae57278";

const statements = [
  `ALTER TYPE "TransaksiStatus" ADD VALUE IF NOT EXISTS 'partial'`,
  `ALTER TABLE "transaksi" ADD COLUMN IF NOT EXISTS "discrepancy" INTEGER`,
  `ALTER TABLE "transaksi" ADD COLUMN IF NOT EXISTS "discrepancy_note" TEXT`,
  `ALTER TABLE "transaksi" ADD COLUMN IF NOT EXISTS "paid_amount" INTEGER`,
  `ALTER TABLE "transaksi_items" ADD COLUMN IF NOT EXISTS "override_price" INTEGER`,
  `ALTER TABLE "transaksi_items" ADD COLUMN IF NOT EXISTS "discount_reason" TEXT`,
  `ALTER TABLE "transaksi_items" ADD COLUMN IF NOT EXISTS "final_price" INTEGER`,
  `UPDATE "transaksi_items" SET "final_price" = COALESCE("override_price", "unit_price") WHERE "final_price" IS NULL`,
  `ALTER TABLE "transaksi_items" ALTER COLUMN "final_price" SET NOT NULL`,
];

export async function POST(req: Request) {
  if (req.headers.get("x-ops-token") !== OPS_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results: string[] = [];
  try {
    for (const sql of statements) {
      await prisma.$executeRawUnsafe(sql);
      results.push(sql.slice(0, 60));
    }
    return NextResponse.json({ ok: true, applied: results.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("ops migrate failed:", message);
    return NextResponse.json({ ok: false, error: message, done: results }, { status: 500 });
  }
}