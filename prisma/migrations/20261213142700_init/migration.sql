-- CreateEnum
CREATE TYPE "StockCategory" AS ENUM ('produk', 'consumable');

-- CreateEnum
CREATE TYPE "StockType" AS ENUM ('stock', 'non_stock');

-- CreateEnum
CREATE TYPE "StockUnit" AS ENUM ('pcs', 'box', 'pack', 'kg', 'liter');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('in', 'out');

-- CreateEnum
CREATE TYPE "ReferenceType" AS ENUM ('pembelian', 'transaksi', 'adjustment', 'retur', 'rusak', 'lainnya');

-- CreateEnum
CREATE TYPE "TransaksiStatus" AS ENUM ('pending', 'completed', 'cancelled', 'refunded');

-- CreateEnum
CREATE TYPE "PembelianStatus" AS ENUM ('ordered', 'received', 'cancelled');

-- CreateEnum
CREATE TYPE "ShiftStatus" AS ENUM ('open', 'closed');

-- CreateTable
CREATE TABLE "shifts" (
    "id" SERIAL NOT NULL,
    "shift_date" TEXT NOT NULL,
    "shift_number" INTEGER NOT NULL,
    "shift_name" TEXT,
    "opened_at" TEXT,
    "opened_by" TEXT,
    "closed_at" TEXT,
    "closed_by" TEXT,
    "cash_total" INTEGER NOT NULL DEFAULT 0,
    "qris_total" INTEGER NOT NULL DEFAULT 0,
    "transfer_total" INTEGER NOT NULL DEFAULT 0,
    "status" "ShiftStatus" NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_audit" (
    "id" SERIAL NOT NULL,
    "shift_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "actor" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shift_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "category" "StockCategory" NOT NULL,
    "type" "StockType" NOT NULL,
    "unit" "StockUnit" NOT NULL DEFAULT 'pcs',
    "current_qty" INTEGER NOT NULL DEFAULT 0,
    "initial_qty" INTEGER NOT NULL DEFAULT 0,
    "min_qty" INTEGER NOT NULL DEFAULT 0,
    "harga_beli" INTEGER NOT NULL DEFAULT 0,
    "harga_jual" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movement" (
    "id" SERIAL NOT NULL,
    "stock_id" INTEGER NOT NULL,
    "movement_type" "MovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reference_type" "ReferenceType" NOT NULL,
    "reference_id" INTEGER,
    "reference_note" TEXT,
    "unit_cost" INTEGER NOT NULL DEFAULT 0,
    "total_cost" INTEGER NOT NULL DEFAULT 0,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL DEFAULT 'system',

    CONSTRAINT "stock_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaksi" (
    "id" SERIAL NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "customer" TEXT NOT NULL,
    "waktu" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "photo" TEXT,
    "status" "TransaksiStatus" NOT NULL DEFAULT 'completed',
    "shift_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transaksi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaksi_items" (
    "id" SERIAL NOT NULL,
    "transaksi_id" INTEGER NOT NULL,
    "stock_id" INTEGER,
    "item_name" TEXT NOT NULL,
    "category" "StockCategory" NOT NULL,
    "type" "StockType" NOT NULL,
    "qty" INTEGER NOT NULL,
    "unit_price" INTEGER NOT NULL,
    "subtotal" INTEGER NOT NULL,

    CONSTRAINT "transaksi_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pembelian" (
    "id" SERIAL NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "supplier" TEXT NOT NULL,
    "waktu" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "status" "PembelianStatus" NOT NULL DEFAULT 'received',
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pembelian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pembelian_items" (
    "id" SERIAL NOT NULL,
    "pembelian_id" INTEGER NOT NULL,
    "stock_id" INTEGER NOT NULL,
    "item_name" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "unit_cost" INTEGER NOT NULL,
    "subtotal" INTEGER NOT NULL,

    CONSTRAINT "pembelian_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "harga" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "harga" INTEGER NOT NULL,
    "satuan" TEXT NOT NULL DEFAULT 'pcs',
    "isi" INTEGER NOT NULL DEFAULT 1,
    "tipe" TEXT NOT NULL DEFAULT 'stock',
    "category" TEXT NOT NULL DEFAULT 'produk',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "harga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "harga_stock" (
    "id" SERIAL NOT NULL,
    "harga_id" INTEGER NOT NULL,
    "stock_id" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,

    CONSTRAINT "harga_stock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shifts_shift_date_status_idx" ON "shifts"("shift_date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "shifts_shift_date_shift_number_key" ON "shifts"("shift_date", "shift_number");

-- CreateIndex
CREATE INDEX "shift_audit_shift_id_idx" ON "shift_audit"("shift_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_name_key" ON "stock"("name");

-- CreateIndex
CREATE INDEX "stock_category_type_idx" ON "stock"("category", "type");

-- CreateIndex
CREATE INDEX "stock_is_active_idx" ON "stock"("is_active");

-- CreateIndex
CREATE INDEX "stock_movement_stock_id_idx" ON "stock_movement"("stock_id");

-- CreateIndex
CREATE INDEX "stock_movement_waktu_idx" ON "stock_movement"("waktu");

-- CreateIndex
CREATE INDEX "stock_movement_reference_type_reference_id_idx" ON "stock_movement"("reference_type", "reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "transaksi_invoice_id_key" ON "transaksi"("invoice_id");

-- CreateIndex
CREATE INDEX "transaksi_waktu_idx" ON "transaksi"("waktu");

-- CreateIndex
CREATE INDEX "transaksi_status_idx" ON "transaksi"("status");

-- CreateIndex
CREATE INDEX "transaksi_shift_id_idx" ON "transaksi"("shift_id");

-- CreateIndex
CREATE INDEX "transaksi_items_transaksi_id_idx" ON "transaksi_items"("transaksi_id");

-- CreateIndex
CREATE INDEX "transaksi_items_stock_id_idx" ON "transaksi_items"("stock_id");

-- CreateIndex
CREATE UNIQUE INDEX "pembelian_invoice_id_key" ON "pembelian"("invoice_id");

-- CreateIndex
CREATE INDEX "pembelian_invoice_id_idx" ON "pembelian"("invoice_id");

-- CreateIndex
CREATE INDEX "pembelian_waktu_idx" ON "pembelian"("waktu");

-- CreateIndex
CREATE UNIQUE INDEX "harga_nama_key" ON "harga"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "harga_stock_harga_id_stock_id_key" ON "harga_stock"("harga_id", "stock_id");

-- AddForeignKey
ALTER TABLE "stock_movement" ADD CONSTRAINT "stock_movement_stock_id_fkey" FOREIGN KEY ("stock_id") REFERENCES "stock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaksi" ADD CONSTRAINT "transaksi_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaksi_items" ADD CONSTRAINT "transaksi_items_transaksi_id_fkey" FOREIGN KEY ("transaksi_id") REFERENCES "transaksi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaksi_items" ADD CONSTRAINT "transaksi_items_stock_id_fkey" FOREIGN KEY ("stock_id") REFERENCES "stock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembelian_items" ADD CONSTRAINT "pembelian_items_pembelian_id_fkey" FOREIGN KEY ("pembelian_id") REFERENCES "pembelian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembelian_items" ADD CONSTRAINT "pembelian_items_stock_id_fkey" FOREIGN KEY ("stock_id") REFERENCES "stock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "harga_stock" ADD CONSTRAINT "harga_stock_harga_id_fkey" FOREIGN KEY ("harga_id") REFERENCES "harga"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "harga_stock" ADD CONSTRAINT "harga_stock_stock_id_fkey" FOREIGN KEY ("stock_id") REFERENCES "stock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
