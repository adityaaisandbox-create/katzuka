"use client";

import Pagination from "@/components/Pagination";
import HamburgerMenu from "@/components/HamburgerMenu";
import { useState, useMemo } from "react";
import { useStock, type Stock } from "@/hooks/useStock";

export default function StockListPage() {
  const { data: stock, loading, error } = useStock(30000);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);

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

      {/* CARDS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {paginatedData.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Tidak ada data stok
          </div>
        ) : (
          paginatedData.map((item: Stock) => {
            const diff = item.current_qty - item.initial_qty;
            const diffColor = diff > 0 ? "text-green-700" : diff < 0 ? "text-red-700" : "text-gray-700";
            const diffSign = diff > 0 ? "+" : "";
            return (
              <div
                key={item.id}
                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-semibold text-gray-900 truncate pr-2">{item.name}</h3>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                    item.type === "stock" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-700"
                  }`}>
                    {item.type}
                  </span>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Kategori:</span>
                    <span className="font-medium text-gray-900">{item.category}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Satuan:</span>
                    <span className="font-medium text-gray-900">{item.unit}</span>
                  </div>
                  <div className="border-t border-gray-100 pt-2 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Stok Awal</span>
                      <span className="font-semibold text-gray-900">{item.initial_qty.toLocaleString("id-ID")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Stok Now</span>
                      <span className="font-bold text-lg text-gray-900">{item.current_qty.toLocaleString("id-ID")}</span>
                    </div>
                    <div className="flex justify-between border-t border-gray-100 pt-1">
                      <span className="text-gray-500">Selisih</span>
                      <span className={`font-semibold ${diffColor}`}>{diffSign}{diff.toLocaleString("id-ID")}</span>
                    </div>
                  </div>
                </div>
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