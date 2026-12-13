# Katzuka Dashboard

Dashboard manajemen stok, shift, penjualan, dan pembelian untuk toko/gerai.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Fitur Utama

- **Stock Management** — CRUD stok, harga, satuan (Dus besar/Dus kecil)
- **Stock Movement** — Tracking masuk/keluar stok dengan tipe IN/OUT/ADJUSTMENT
- **Shifts** — Manajemen shift karyawan
- **Penjualan** — Transaksi penjualan dengan detail item
- **Pembelian** — Transaksi pembelian dari supplier
- **API** — REST API untuk semua fitur di atas

## Tech Stack

- Next.js 14 (App Router)
- Prisma ORM + Neon PostgreSQL
- Tailwind CSS
- TypeScript

## Deploy

Project ini ter-deploy di Vercel: https://katzuka.vercel.app