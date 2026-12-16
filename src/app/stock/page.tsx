"use client";

import Pagination from "@/components/Pagination";
import Table from "@/components/Table";
import HamburgerMenu from "@/components/HamburgerMenu";
import { useState, useMemo } from "react";
import { useStock, type Stock } from "@/hooks/useStock";
import { useStockMovement, type StockMovement } from "@/hooks/useStockMovement";
import { formatJakartaTime } from "@/lib/timezone";

const movementColumns = [
  { header: "Waktu", accessor: "waktu" },
  { header: "Tipe", accessor: "movement_type" },
  { header: "Qty", accessor: "quantity" },
  { header: "Sumber / Keterangan", accessor: "source" },
  { header: "Catatan", accessor: "note" },
];

export default function StockListPage() {
  const { data: stock, loading: stockLoading, error: stockError, refresh: refreshStock } = useStock(30000);
  const { data: movementData, loading: movementLoading, error: movementError, refresh: refreshMovement } = useStockMovement(30000);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(24);
  const [movementPage, setMovementPage] = useState(1);
  const [movementItemsPerPage, setMovementItemsPerPage] = useState(10);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    stock_id: "",
    adjustment_type: "rusak",
    quantity: 1,
    note: "",
  });
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);
  const [adjustError, setAdjustError] = useState("");

  const totalPages = Math.ceil(stock.length / itemsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return stock.slice(start, start + itemsPerPage);
  }, [stock, currentPage, itemsPerPage]);

  const adjustmentTypes = [
    { value: "rusak", label: "Stok Rusak (Keluar)", movement_type: "out" as const },
    { value: "retur", label: "Stok Retur (Masuk)", movement_type: "in" as const },
    { value: "koreksi", label: "Koreksi Stok", movement_type: "out" as const },
  ];

  const filteredMovement = useMemo(() => {
    return [...movementData].sort((a, b) => new Date(b.waktu).getTime() - new Date(a.waktu).getTime());
  }, [movementData]);

  const movementTotalPages = Math.ceil(filteredMovement.length / movementItemsPerPage) || 1;
  const paginatedMovement = filteredMovement.slice(
    (movementPage - 1) * movementItemsPerPage,
    movementPage * movementItemsPerPage
  );

  const loading = stockLoading || movementLoading;
  const error = stockError || movementError;

  const refresh = () => {
    refreshStock();
    refreshMovement();
  };

  const openAdjustModal = (stockId?: string) => {
    setAdjustForm({
      stock_id: stockId || "",
      adjustment_type: "rusak",
      quantity: 1,
      note: "",
    });
    setAdjustError("");
    setShowAdjustModal(true);
  };

  const closeAdjustModal = () => {
    setShowAdjustModal(false);
    setAdjustError("");
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustError("");
    setAdjustSubmitting(true);

    const selectedType = adjustmentTypes.find((t) => t.value === adjustForm.adjustment_type);
    if (!selectedType) {
      setAdjustError("Tipe adjustment tidak valid");
      setAdjustSubmitting(false);
      return;
    }

    let movementType = selectedType.movement_type;
    let referenceNote = `Adjustment: ${adjustForm.adjustment_type}`;

    if (adjustForm.adjustment_type === "koreksi") {
      movementType = adjustForm.quantity >= 0 ? "in" : "out";
      referenceNote = `Koreksi: ${adjustForm.note || "Manual"}`;
    } else if (adjustForm.adjustment_type === "rusak") {
      referenceNote = `Rusak: ${adjustForm.note || "-"}`;
    } else if (adjustForm.adjustment_type === "retur") {
      referenceNote = `Retur: ${adjustForm.note || "-"}`;
    }

    const qty = Math.abs(adjustForm.quantity);

    try {
      const res = await fetch("/api/stock/movement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stock_id: parseInt(adjustForm.stock_id),
          movement_type: movementType,
          quantity: qty,
          reference_type: "adjustment",
          reference_id: null,
          reference_note: referenceNote,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan adjustment");
      }

      closeAdjustModal();
      refresh();
    } catch (err) {
      setAdjustError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setAdjustSubmitting(false);
    }
  };

  if (loading)
    return <div className="flex justify-center py-8">Memuat stok...</div>;

  if (error)
    return <div className="text-red-600 p-4">Error: {error}</div>;

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <HamburgerMenu role="admin" />
          <h1 className="text-lg font-semibold">Stok Per Shift</h1>
        </div>
        <button
          onClick={() => openAdjustModal()}
          className="w-full md:w-auto px-4 py-2 bg-indigo-700 text-white rounded-lg font-medium hover:bg-indigo-800 flex-shrink-0"
        >
          + Adjustment Stok
        </button>
      </div>

      {/* CARDS GRID - style like /list/stock-movement */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 mb-6">
        {paginatedData.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Tidak ada data stok
          </div>
        ) : (
          paginatedData.map((item: Stock) => {
            const diff = item.current_qty - item.initial_qty;
            const bgColor = item.current_qty <= 0
              ? "bg-red-50 border-red-200 hover:bg-red-100"
              : item.current_qty <= 5
              ? "bg-yellow-50 border-yellow-200 hover:bg-yellow-100"
              : "bg-green-50 border-green-200 hover:bg-green-100";
            return (
              <div
                key={item.id}
                className={`p-2 rounded border text-center cursor-default transition-colors ${bgColor}`}
              >
                <p className="text-[10px] font-medium text-gray-600 uppercase tracking-wide truncate">
                  {item.name}
                </p>
                <p className="text-base font-bold text-gray-800 mt-0.5">
                  {item.initial_qty.toLocaleString("id-ID")} | {item.current_qty.toLocaleString("id-ID")}
                </p>
                <p className="text-[9px] text-gray-400 mt-0.5">
                  Selisih: {diff > 0 ? "+" : ""}{diff.toLocaleString("id-ID")}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* PAGINATION for cards */}
      {totalPages > 1 && (
        <div className="mb-6">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            onItemsPerPageChange={(val) => {
              setItemsPerPage(val);
              setCurrentPage(1);
            }}
          />
        </div>
      )}

      {/* STOCK MOVEMENT TABLE */}
      <div className="border-t border-gray-200 pt-4">
        <h2 className="text-lg font-semibold mb-3">Pergerakan Stok</h2>
        <Table
          columns={movementColumns}
          renderRow={(item: StockMovement) => {
            const isIn = item.movement_type === "in";
            const typeLabel = isIn ? "Masuk" : "Keluar";
            const typeColor = isIn ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700";
            let referenceDisplay = item.reference_type;
            if (item.reference_id) {
              referenceDisplay += ` #${item.reference_id}`;
            }
            return (
              <tr
                key={item.id}
                className="border-t border-gray-100 hover:bg-gray-50"
              >
                <td className="p-2 text-sm">{formatJakartaTime(item.waktu)}</td>
                <td className="p-2">
                  <span className={`px-2 py-1 text-xs rounded-full ${typeColor} font-medium`}>
                    {typeLabel}
                  </span>
                </td>
                <td className="p-2 text-right text-sm">
                  {isIn ? "+" : "-"}{item.quantity} {item.unit || ""}
                </td>
                <td className="p-2 text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-700 font-medium">
                      {referenceDisplay}
                    </span>
                    {item.reference_note && (
                      <span className="text-xs text-gray-500 max-w-xs truncate" title={item.reference_note}>
                        {item.reference_note}
                      </span>
                    )}
                  </div>
                </td>
                <td className="p-2 text-sm text-gray-600">
                  {item.reference_note || "-"}
                </td>
              </tr>
            );
          }}
          data={paginatedMovement}
        />

        {/* PAGINATION for movement table */}
        {movementTotalPages > 1 && (
          <Pagination
            currentPage={movementPage}
            totalPages={movementTotalPages}
            onPageChange={setMovementPage}
            itemsPerPage={movementItemsPerPage}
            onItemsPerPageChange={(val) => {
              setMovementItemsPerPage(val);
              setMovementPage(1);
            }}
          />
        )}
      </div>

      {/* ADJUSTMENT MODAL */}
      {showAdjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Adjustment Stok</h2>
              <button
                onClick={closeAdjustModal}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              {adjustError && (
                <div className="bg-red-50 text-red-700 text-sm rounded-lg p-3">
                  {adjustError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Produk</label>
                <select
                  value={adjustForm.stock_id}
                  onChange={(e) => setAdjustForm({ ...adjustForm, stock_id: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                >
                  <option value="">Pilih produk</option>
                  {stock.filter((s) => s.is_active).map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name} (stok: {s.current_qty} {s.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipe Adjustment</label>
                <select
                  value={adjustForm.adjustment_type}
                  onChange={(e) =>
                    setAdjustForm({ ...adjustForm, adjustment_type: e.target.value as "rusak" | "retur" | "koreksi" })
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                >
                  {adjustmentTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Qty {adjustForm.adjustment_type === "koreksi" ? "(negatif = keluar, positif = masuk)" : ""}
                </label>
                <input
                  type="number"
                  value={adjustForm.quantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, quantity: parseInt(e.target.value) || 0 })}
                  min={adjustForm.adjustment_type === "koreksi" ? -9999 : 1}
                  max={9999}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Catatan (opsional)</label>
                <input
                  type="text"
                  value={adjustForm.note}
                  onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })}
                  placeholder="Alasan rusak, nomor retur, dll"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeAdjustModal}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={adjustSubmitting}
                  className="flex-1 px-4 py-2 bg-indigo-700 text-white rounded-lg font-medium hover:bg-indigo-800 disabled:opacity-50"
                >
                  {adjustSubmitting ? "Menyimpan..." : "Simpan Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}