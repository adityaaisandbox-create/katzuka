'use server';

import { prisma } from '@/lib/prisma';

// Helper to retry database operations during Neon cold start
async function withDbRetry<T>(fn: () => Promise<T>, retries = 3, delayMs = 2000): Promise<T> {
  let lastError: Error;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      // Check if it's a connection error (Neon cold start)
      if (lastError.message.includes("Can't reach database server") || 
          lastError.message.includes('P1001') ||
          lastError.message.includes('P1017')) {
        if (i < retries - 1) {
          await new Promise(r => setTimeout(r, delayMs * (i + 1))); // Exponential backoff
          continue;
        }
      }
      throw lastError;
    }
  }
  throw lastError!;
}

// Optional revalidatePath for non-Next.js contexts (e.g., testing)
const revalidatePath = (() => {
  // Check if we're in a Next.js context by checking for NEXT_RUNTIME env
  if (process.env.NEXT_RUNTIME) {
    try {
      const { revalidatePath: nextRevalidatePath } = require('next/cache');
      return nextRevalidatePath;
    } catch {
      return () => {}; // no-op for testing/standalone
    }
  }
  return () => {}; // no-op for testing/standalone
})();

export type StockCategory = 'produk' | 'consumable';
export type StockType = 'stock' | 'non_stock';
export type MovementType = 'in' | 'out';
export type ReferenceType = 'pembelian' | 'transaksi' | 'adjustment' | 'retur' | 'rusak' | 'lainnya';
export type TransaksiStatus = 'pending' | 'completed' | 'partial' | 'cancelled' | 'refunded';
export type PembelianStatus = 'ordered' | 'received' | 'cancelled';

export interface CreateTransaksiItem {
  hargaId?: number | null;
  stockComponents?: { stockId: number; qty: number }[] | null;
  stockId?: number | null;
  itemName: string;
  category: StockCategory;
  type: StockType;
  qty: number;
  unitPrice: number;
  overridePrice?: number | null;
  discountReason?: string | null;
  subtotal?: number;
}

export interface CreateTransaksiData {
  invoiceId: string;
  customer: string;
  waktu: string;
  phone: string;
  address: string;
  total: number;
  paidAmount?: number | null;
  discrepancy?: number | null;
  discrepancyNote?: string | null;
  photo?: string | null;
  items: CreateTransaksiItem[];
  shiftId?: number | null;
  status?: TransaksiStatus;
}

export interface CreatePembelianItem {
  stockId: number;
  itemName: string;
  qty: number;
  unitCost: number;
  subtotal?: number;
}

export interface CreatePembelianData {
  invoiceId: string;
  supplier: string;
  waktu: string;
  total: number;
  status?: PembelianStatus;
  note?: string | null;
  items: CreatePembelianItem[];
}

export interface CreateStockMovementData {
  stockId: number;
  movementType: MovementType;
  quantity: number;
  referenceType: ReferenceType;
  referenceId?: number | null;
  referenceNote?: string | null;
  unitCost?: number;
}

/**
 * Update stock.currentQty and create stock_movement record
 * This replaces the SQLite triggers
 */
async function handleStockMovement(
  tx: any,
  stockId: number,
  movementType: MovementType,
  quantity: number,
  referenceType: ReferenceType,
  referenceId?: number | null,
  referenceNote?: string | null,
  unitCost?: number
) {
  const totalCost = quantity * (unitCost || 0);

  // Update stock current_qty
  await tx.stock.update({
    where: { id: stockId },
    data: {
      currentQty: movementType === 'in' 
        ? { increment: quantity } 
        : { decrement: quantity },
      updatedAt: new Date(),
    },
  });

  // Create stock_movement record
  await tx.stockMovement.create({
    data: {
      stockId,
      movementType,
      quantity,
      referenceType,
      referenceId,
      referenceNote,
      unitCost: unitCost || 0,
      totalCost,
      waktu: new Date(),
      createdBy: 'system',
    },
  });
}

/**
 * Create transaksi with automatic stock movement OUT
 * Replaces: trg_transaksi_items_after_insert trigger
 */
export async function createTransaksi(data: CreateTransaksiData) {
  // Validate stock availability for 'stock' type items
  for (const item of data.items) {
    if (item.type === 'stock') {
      // If stockComponents provided, validate each component
      if (item.stockComponents && item.stockComponents.length > 0) {
        for (const comp of item.stockComponents) {
          const stock = await withDbRetry(() =>
            prisma.stock.findUnique({ where: { id: comp.stockId } })
          );
          if (!stock) {
            throw new Error(`Stock item not found for ${item.itemName}`);
          }
          const neededQty = comp.qty * item.qty;
          if (stock.currentQty < neededQty) {
            throw new Error(`Stok tidak cukup untuk ${stock.name} (butuh ${neededQty} untuk ${item.itemName} x${item.qty}): tersedia ${stock.currentQty}`);
          }
        }
      } else if (item.stockId) {
        // Fallback to old behavior
        const stockId = item.stockId;
        const stock = await withDbRetry(() =>
          prisma.stock.findUnique({ where: { id: stockId } })
        );
        if (!stock) {
          throw new Error(`Stock item not found: ${item.itemName}`);
        }
        if (stock.currentQty < item.qty) {
          throw new Error(`Stok tidak cukup untuk ${stock.name}: tersedia ${stock.currentQty}, butuh ${item.qty}`);
        }
      }
    }
  }

  // Determine status based on discrepancy
  const discrepancy = data.discrepancy ?? 0;
  const defaultStatus: TransaksiStatus = discrepancy < 0 ? 'partial' : 'completed';

  const result = await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    // Create transaksi
    const transaksi = await tx.transaksi.create({
      data: {
        invoiceId: data.invoiceId,
        customer: data.customer,
        waktu: data.waktu,
        phone: data.phone,
        address: data.address,
        total: data.total,
        paidAmount: data.paidAmount ?? null,
        discrepancy: data.discrepancy ?? null,
        discrepancyNote: data.discrepancyNote ?? null,
        photo: data.photo,
        status: data.status ?? defaultStatus,
        shiftId: data.shiftId,
      },
    });

    // Create transaksi_items + stock_movement OUT
    for (const item of data.items) {
      const finalPrice = item.overridePrice ?? item.unitPrice;
      const subtotal = item.subtotal ?? item.qty * finalPrice;

      await tx.transaksiItem.create({
        data: {
          transaksiId: transaksi.id,
          stockId: item.stockId ?? null,
          itemName: item.itemName,
          category: item.category,
          type: item.type,
          qty: item.qty,
          unitPrice: item.unitPrice,
          overridePrice: item.overridePrice ?? null,
          finalPrice,
          discountReason: item.discountReason ?? null,
          subtotal,
        },
      });

      // Handle stock movement OUT for 'stock' type items
      if (item.type === 'stock') {
        if (item.stockComponents && item.stockComponents.length > 0) {
          // Create stock movement for each component
          for (const comp of item.stockComponents) {
            await handleStockMovement(
              tx,
              comp.stockId,
              'out',
              comp.qty * item.qty,
              'transaksi',
              transaksi.id,
              `Component: ${item.itemName}`,
              item.unitPrice
            );
          }
        } else if (item.stockId) {
          // Fallback to old behavior
          await handleStockMovement(
            tx,
            item.stockId,
            'out',
            item.qty,
            'transaksi',
            transaksi.id,
            undefined,
            item.unitPrice
          );
        }
      }
    }

    return transaksi;
  }))
;

  revalidatePath('/admin/list/penjualan');
  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { id: result.id, invoiceId: result.invoiceId };
}

/**
 * Update transaksi with automatic stock movement handling
 * Handles status changes: completed ↔ cancelled/refunded/partial
 */
export async function updateTransaksi(
  id: number,
  data: Partial<CreateTransaksiData> & { status?: TransaksiStatus }
) {
  const existing = await withDbRetry(() =>
    prisma.transaksi.findUnique({
      where: { id },
      include: { items: true },
    })
  );

  if (!existing) {
    throw new Error('Transaksi not found');
  }

  const newStatus = data.status ?? existing.status;
  const oldStatus = existing.status;

  // If status changes from completed/partial to cancelled/refunded → reverse stock movements
  // If status changes to completed/partial from non-completed → create stock movements
  const shouldReverse = (oldStatus === 'completed' || oldStatus === 'partial') && newStatus !== 'completed' && newStatus !== 'partial';
  const shouldCreate = (oldStatus !== 'completed' && oldStatus !== 'partial') && (newStatus === 'completed' || newStatus === 'partial');

  const result = await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    // If items are being replaced, reverse old stock movements first
    if (data.items) {
      for (const item of existing.items) {
        if (item.type === 'stock' && item.stockId) {
          // Only reverse if the old status would have created movements
          if (oldStatus === 'completed' || oldStatus === 'partial') {
            await handleStockMovement(
              tx,
              item.stockId,
              'in', // Reverse: OUT becomes IN
              item.qty,
              'transaksi',
              existing.id,
              'Reversal: items updated',
              item.unitPrice
            );
          }
        }
      }
    }

    // Reverse old stock movements if status changes from completed/partial to cancelled/refunded
    if (shouldReverse) {
      for (const item of existing.items) {
        if (item.type === 'stock' && item.stockId) {
          await handleStockMovement(
            tx,
            item.stockId,
            'in', // Reverse: OUT becomes IN
            item.qty,
            'transaksi',
            existing.id,
            'Reversal: status changed from completed/partial',
            item.unitPrice
          );
        }
      }
    }

    // Update transaksi
    const transaksi = await tx.transaksi.update({
      where: { id },
      data: {
        invoiceId: data.invoiceId,
        customer: data.customer,
        waktu: data.waktu,
        phone: data.phone,
        address: data.address,
        total: data.total,
        paidAmount: data.paidAmount ?? null,
        discrepancy: data.discrepancy ?? null,
        discrepancyNote: data.discrepancyNote ?? null,
        photo: data.photo,
        status: data.status,
        updatedAt: new Date(),
      },
    });

    // Replace items if provided
    if (data.items) {
      // Delete old items
      await tx.transaksiItem.deleteMany({ where: { transaksiId: id } });

      // Create new items
      for (const item of data.items) {
        const finalPrice = item.overridePrice ?? item.unitPrice;
        const subtotal = item.subtotal ?? item.qty * finalPrice;

        await tx.transaksiItem.create({
          data: {
            transaksiId: id,
            stockId: item.stockId ?? null,
            itemName: item.itemName,
            category: item.category,
            type: item.type,
            qty: item.qty,
            unitPrice: item.unitPrice,
            overridePrice: item.overridePrice ?? null,
            finalPrice,
            discountReason: item.discountReason ?? null,
            subtotal,
          },
        });

        // Create new stock movements if status is completed/partial
        if ((newStatus === 'completed' || newStatus === 'partial') && item.type === 'stock') {
          if (item.stockComponents && item.stockComponents.length > 0) {
            // Create stock movement for each component
            for (const comp of item.stockComponents) {
              await handleStockMovement(
                tx,
                comp.stockId,
                'out',
                comp.qty * item.qty,
                'transaksi',
                id,
                `Component: ${item.itemName}`,
                item.unitPrice
              );
            }
          } else if (item.stockId) {
            // Fallback to old behavior
            await handleStockMovement(
              tx,
              item.stockId,
              'out',
              item.qty,
              'transaksi',
              id,
              undefined,
              item.unitPrice
            );
          }
        }
      }
    } else if (shouldCreate) {
      // Status changed to completed/partial, create stock movements for existing items
      // Existing items only have stockId, use that
      for (const item of existing.items) {
        if (item.type === 'stock' && item.stockId) {
          await handleStockMovement(
            tx,
            item.stockId,
            'out',
            item.qty,
            'transaksi',
            id,
            undefined,
            item.unitPrice
          );
        }
      }
    }

    return transaksi;
  }));

  revalidatePath('/admin/list/penjualan');
  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { success: true };
}

/**
 * Delete transaksi and reverse stock movements if completed
 */
export async function deleteTransaksi(id: number) {
  const existing = await withDbRetry(() =>
    prisma.transaksi.findUnique({
      where: { id },
      include: { items: true },
    })
  );

  if (!existing) {
    throw new Error('Transaksi not found');
  }

  await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    // Reverse stock movements if completed
    if (existing.status === 'completed') {
      for (const item of existing.items) {
        if (item.type === 'stock' && item.stockId) {
          await handleStockMovement(
            tx,
            item.stockId,
            'in', // Reverse
            item.qty,
            'transaksi',
            existing.id,
            'Reversal: transaksi deleted',
            item.unitPrice
          );
        }
      }
    }

    // Delete stock movements for this transaksi
    await tx.stockMovement.deleteMany({ where: { referenceType: 'transaksi', referenceId: id } });

    // Delete items (cascade will handle this, but explicit is clearer)
    await tx.transaksiItem.deleteMany({ where: { transaksiId: id } });
    
    // Delete transaksi
    await tx.transaksi.delete({ where: { id } });
  }))
;

  revalidatePath('/admin/list/penjualan');
  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { success: true };
}

/**
 * Create pembelian with automatic stock movement IN
 * Replaces: trg_pembelian_items_after_insert trigger
 */
export async function createPembelian(data: CreatePembelianData) {
  const result = await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    const pembelian = await tx.pembelian.create({
      data: {
        invoiceId: data.invoiceId,
        supplier: data.supplier,
        waktu: data.waktu,
        total: data.total,
        status: data.status || 'received',
        note: data.note,
      },
    });

    // Create pembelian_items + stock_movement IN
    for (const item of data.items) {
      await tx.pembelianItem.create({
        data: {
          pembelianId: pembelian.id,
          stockId: item.stockId,
          itemName: item.itemName,
          qty: item.qty,
          unitCost: item.unitCost,
          subtotal: item.subtotal ?? item.qty * item.unitCost,
        },
      });

      // Handle stock movement IN only if status is 'received'
      if ((data.status || 'received') === 'received') {
        await handleStockMovement(
          tx,
          item.stockId,
          'in',
          item.qty,
          'pembelian',
          pembelian.id,
          undefined,
          item.unitCost
        );
      }
    }

    return pembelian;
  }))
;

  revalidatePath('/admin/list/pembelian');
  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { id: result.id, invoiceId: result.invoiceId };
}

/**
 * Update pembelian with automatic stock movement handling
 * Handles status changes: received ↔ ordered/cancelled
 */
export async function updatePembelian(
  id: number,
  data: Partial<CreatePembelianData> & { status?: PembelianStatus }
) {
  const existing = await prisma.pembelian.findUnique({
    where: { id },
    include: { items: true },
  });

  if (!existing) {
    throw new Error('Pembelian not found');
  }

  const newStatus = data.status ?? existing.status;
  const oldStatus = existing.status;

  const shouldReverse = oldStatus === 'received' && newStatus !== 'received';
  const shouldCreate = oldStatus !== 'received' && newStatus === 'received';

  const result = await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    // If items are being replaced, reverse old stock movements first
    if (data.items) {
      for (const item of existing.items) {
        // Only reverse if the old status would have created movements
        if (oldStatus === 'received') {
          await handleStockMovement(
            tx,
            item.stockId,
            'out', // Reverse: IN becomes OUT
            item.qty,
            'pembelian',
            existing.id,
            'Reversal: items updated',
            item.unitCost
          );
        }
      }
    }

    if (shouldReverse) {
      for (const item of existing.items) {
        await handleStockMovement(
          tx,
          item.stockId,
          'out', // Reverse: IN becomes OUT
          item.qty,
          'pembelian',
          existing.id,
          'Reversal: status changed from received',
          item.unitCost
        );
      }
    }

    const pembelian = await tx.pembelian.update({
      where: { id },
      data: {
        invoiceId: data.invoiceId,
        supplier: data.supplier,
        waktu: data.waktu,
        total: data.total,
        status: data.status,
        note: data.note,
        updatedAt: new Date(),
      },
    });

    if (data.items) {
      await tx.pembelianItem.deleteMany({ where: { pembelianId: id } });

      for (const item of data.items) {
        await tx.pembelianItem.create({
          data: {
            pembelianId: id,
            stockId: item.stockId,
            itemName: item.itemName,
            qty: item.qty,
            unitCost: item.unitCost,
            subtotal: item.subtotal ?? item.qty * item.unitCost,
          },
        });

        if (newStatus === 'received') {
          await handleStockMovement(
            tx,
            item.stockId,
            'in',
            item.qty,
            'pembelian',
            id,
            undefined,
            item.unitCost
          );
        }
      }
    } else if (shouldCreate) {
      for (const item of existing.items) {
        await handleStockMovement(
          tx,
          item.stockId,
          'in',
          item.qty,
          'pembelian',
          id,
          undefined,
          item.unitCost
        );
      }
    }

    return pembelian;
  }))
;

  revalidatePath('/admin/list/pembelian');
  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { success: true };
}

/**
 * Delete pembelian and reverse stock movements if received
 */
export async function deletePembelian(id: number) {
  const existing = await withDbRetry(() =>
    prisma.pembelian.findUnique({
      where: { id },
      include: { items: true },
    })
  );

  if (!existing) {
    throw new Error('Pembelian not found');
  }

  await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    if (existing.status === 'received') {
      for (const item of existing.items) {
        await handleStockMovement(
          tx,
          item.stockId,
          'out', // Reverse
          item.qty,
          'pembelian',
          existing.id,
          'Reversal: pembelian deleted',
          item.unitCost
        );
      }
    }

    // Delete stock movements for this pembelian
    await tx.stockMovement.deleteMany({ where: { referenceType: 'pembelian', referenceId: id } });

    await tx.pembelianItem.deleteMany({ where: { pembelianId: id } });
    await tx.pembelian.delete({ where: { id } });
  }))
;

  revalidatePath('/admin/list/pembelian');
  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { success: true };
}

/**
 * Create manual stock movement (adjustment, retur, rusak, lainnya)
 */
export async function createStockMovement(data: CreateStockMovementData) {
  const stock = await prisma.stock.findUnique({ where: { id: data.stockId } });
  if (!stock) {
    throw new Error('Stock item not found');
  }

  if (data.movementType === 'out' && stock.currentQty < data.quantity) {
    throw new Error(`Stok tidak cukup: tersedia ${stock.currentQty}, butuh ${data.quantity}`);
  }

  const result = await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    await handleStockMovement(
      tx,
      data.stockId,
      data.movementType,
      data.quantity,
      data.referenceType,
      data.referenceId,
      data.referenceNote,
      data.unitCost
    );

    const movement = await tx.stockMovement.create({
      data: {
        stockId: data.stockId,
        movementType: data.movementType,
        quantity: data.quantity,
        referenceType: data.referenceType,
        referenceId: data.referenceId,
        referenceNote: data.referenceNote,
        unitCost: data.unitCost || 0,
        totalCost: data.quantity * (data.unitCost || 0),
        waktu: new Date(),
        createdBy: 'system',
      },
    });

    return movement;
  }))
;

  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { id: result.id };
}

/**
 * Delete stock movement and reverse stock.currentQty
 * Replaces: trg_stock_movement_after_delete trigger
 */
export async function deleteStockMovement(id: number) {
  const existing = await withDbRetry(() =>
    prisma.stockMovement.findUnique({ where: { id } })
  );
  if (!existing) {
    throw new Error('Stock movement not found');
  }

  await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
    // Reverse stock.currentQty
    await tx.stock.update({
      where: { id: existing.stockId },
      data: {
        currentQty: existing.movementType === 'in' 
          ? { decrement: existing.quantity } 
          : { increment: existing.quantity },
        updatedAt: new Date(),
      },
    });

    // Delete stock_movement
    await tx.stockMovement.delete({ where: { id } });
  }))
;

  revalidatePath('/admin/list/stock-movement');
  revalidatePath('/admin/list/produk');
  
  return { success: true };
}