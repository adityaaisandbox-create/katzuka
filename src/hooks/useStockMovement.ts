import { useState, useEffect, useCallback } from 'react';

export type StockMovement = {
  id: number;
  stock_id: number;
  movement_type: 'in' | 'out';
  quantity: number;
  reference_type: string;
  reference_id: number | null;
  reference_note: string | null;
  unit_cost: number | null;
  total_cost: number | null;
  waktu: string; // normalized to "YYYY-MM-DD HH:MM:SS"
  created_by: string;
  stock_name: string;
  category: string;
  type: string;
  unit: string;
};

export function useStockMovement(intervalMs = 30000) {
  const [data, setData] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const normalizeWaktu = (waktu: string | number | Date): string => {
    if (typeof waktu === 'number') {
      // Prisma stores as timestamp (ms)
      return new Date(waktu).toISOString().replace('T', ' ').slice(0, 19);
    }
    if (waktu instanceof Date) {
      return waktu.toISOString().replace('T', ' ').slice(0, 19);
    }
    // String: could be SQLite format "YYYY-MM-DD HH:MM:SS" or ISO 8601 "YYYY-MM-DDTHH:MM:SS.sssZ"
    if (typeof waktu === 'string') {
      if (waktu.includes('T')) {
        // ISO 8601 format from PostgreSQL/Prisma
        return waktu.replace('T', ' ').replace('Z', '').slice(0, 19);
      }
      // Already in SQLite format
      return waktu;
    }
    return String(waktu);
  };

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/stock/movement');
      if (!res.ok) throw new Error('Failed to fetch');
      const json = await res.json();
      const normalized = (json.data || []).map((item: any) => ({
        ...item,
        // Map camelCase API fields to snake_case expected by component
        stock_id: item.stockId,
        movement_type: item.movementType,
        reference_type: item.referenceType,
        reference_id: item.referenceId,
        reference_note: item.referenceNote,
        unit_cost: item.unitCost,
        total_cost: item.totalCost,
        created_by: item.createdBy,
        stock_name: item.stock?.name,
        category: item.stock?.category,
        type: item.stock?.type,
        unit: item.stock?.unit,
        waktu: normalizeWaktu(item.waktu),
      }));
      setData(normalized);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchData();
    const timer = setInterval(fetchData, intervalMs);
    return () => clearInterval(timer);
  }, [fetchData, intervalMs]);

  return { data, loading, error, refresh };
}