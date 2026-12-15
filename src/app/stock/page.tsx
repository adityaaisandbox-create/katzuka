"use client";

import Pagination from "@/components/Pagination";
import Table from "@/components/Table";
import HamburgerMenu from "@/components/HamburgerMenu";
import { useState, useMemo } from "react";
import { useStock, type Stock } from "@/hooks/useStock";

const columns = [
  { header: "Nama Produk", accessor: "name" },
  { header: "Kategori", accessor: "category" },
  { header: "Tipe", accessor: "type" },
  { header: "Satuan", accessor: "unit" },
  { header: "Stok Awal", accessor: "initial_qty" },
  { header: "Stok Sekarang", accessor: "current_qty" },
  { header: "Selisih", accessor: "diff" },
];

export default function StockListPage() {
  const { data: stock, loading, error } = useStock(30000);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const totalPages = Math.ceil(stock.length / itemsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return stock.slice(start, start + itemsPerPage);
  }, [stock, currentPage, itemsPerPage]);

  if (loading) return <div className="flex justify-center py-8">Memuat stok...</div>;
  if (error) return <div className="text-red-600 p-4">Error: {error}</div>;

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <HamburgerMenu role="admin" />
          <h1 className="text-lg font-semibold">Stok Per Shift</h1>
        </div>
      </div>

      {/* TABLE */}
      <Table
        columns={columns}
        renderRow={(item: Stock) => (
          <tr key={item.id} className="border-t border-gray-100 hover:bg-gray-50">
            <td className="p-2">{item.name}</td>
            <td className="p-2">{item.category}</td>
            <td className="p-2">{item.type}</td>
            <td className="p-2">{item.unit}</td>
            <td className="p-2 text-right">{item.initial_qty.toLocaleString("id-ID")}</td>
            <td className="p-2 text-right">{item.current_qty.toLocaleString("id-ID")}</td>
            <td className="p-2 text-right">
              {(() => {
                const diff = item.current_qty - item.initial_qty;
                const color = diff > 0 ? "text-green-700" : diff < 0 ? "text-red-700" : "text-gray-700";
                const sign = diff > 0 ? "+" : "";
                return <span className={color}>{sign}{diff.toLocaleString("id-ID")}</span>;
              })()}
            </td>
          </tr>
        )}
        data={paginatedData}
      />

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
