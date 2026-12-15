"use client";

import Pagination from "@/components/Pagination";
import HamburgerMenu from "@/components/HamburgerMenu";
import { useState, useMemo } from "react";
import { useStock, type Stock } from "@/hooks/useStock";

export default function StockListPage() {
  const { data: stock, loading, error } = useStock(30000);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(24);

  const totalPages = Math.ceil(stock.length / itemsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return stock.slice(start, start + itemsPerPage);
  }, [stock, currentPage, itemsPerPage]);

  if (loading)
    return <div className="flex justify-center py-8">Memuat stok...</div>;

  if (error)
    return <div className="text-red-600 p-4">Error: {error}</div>;

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <HamburgerMenu role="admin" />
          <h1 className="text-lg font-semibold">Stok Per Shift</h1>
        </div>
      </div>

      {/* CARDS GRID - style like /list/stock-movement */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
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

      {/* PAGINATION */}
      {totalPages > 1 && (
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
      )}
    </div>
  );
}