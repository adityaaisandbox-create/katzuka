import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function clearDatabase() {
  console.log('Clearing all tables...')

  // Delete in dependency order (children first)
  await prisma.stockMovement.deleteMany()
  console.log('✓ StockMovement cleared')

  await prisma.transaksiItem.deleteMany()
  console.log('✓ TransaksiItem cleared')

  await prisma.transaksi.deleteMany()
  console.log('✓ Transaksi cleared')

  await prisma.pembelianItem.deleteMany()
  console.log('✓ PembelianItem cleared')

  await prisma.pembelian.deleteMany()
  console.log('✓ Pembelian cleared')

  await prisma.hargaStock.deleteMany()
  console.log('✓ HargaStock cleared')

  await prisma.harga.deleteMany()
  console.log('✓ Harga cleared')

  await prisma.shiftAudit.deleteMany()
  console.log('✓ ShiftAudit cleared')

  await prisma.shift.deleteMany()
  console.log('✓ Shift cleared')

  await prisma.stock.deleteMany()
  console.log('✓ Stock cleared')

  // Note: User table is typically not cleared to preserve admin access
  console.log('\nAll data tables cleared. User table preserved.')
}

clearDatabase()
  .catch((e) => {
    console.error('Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })