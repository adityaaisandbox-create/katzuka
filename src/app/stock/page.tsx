"use client";

import Pagination from "@/components/Pagination";
import Table from "@/components/Table";
import TableSearch from "@/components/TableSearch";
import { useState, useEffect, useMemo } from "react";
import { useStock, type Stock } from "@/hooks/useStock";
import { getJakartaToday } from "@/lib/timezone";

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
  const { data: stock, loading, error, refresh } = useStock(30000);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const filteredStock = useMemo(() => {
    return stock.filter((item) =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [stock, searchTerm]);

  const totalPages = Math.ceil(filteredStock.length / itemsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredStock.slice(start, start + itemsPerPage);
  }, [filteredStock, currentPage, itemsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  if (loading) return <div className="flex justify-center py-8">Memuat stok...</div>;
  if (error) return <div className="text-red-600 p-4">Error: {error}</div>;

  const totalItems = filteredStock.length;
  const totalInitial = filteredStock.reduce((sum, item) => sum + item.initial_qty, 0);
  const totalCurrent = filteredStock.reduce((sum, item) => sum + item.current_qty, 0);

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
        <h1 className="text-lg font-semibold">Stok Per Shift</h1>
        <div className="flex items-center gap-4">
          <TableSearch value={searchTerm} onChange={setSearchTerm} placeholder="Cari nama/kategori..." />
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
          <p className="text-xs text-blue-700 uppercase tracking-wide">Total Produk</p>
          <p className="text-2xl font-bold text-blue-800">{totalItems}</p>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
          <p className="text-xs text-gray-700 uppercase tracking-wide">Stok Awal Shift</p>
          <p className="text-2xl font-bold text-gray-800">{totalInitial.toLocaleString("id-ID")}</p>
        </div>
        <div className="bg-green-50 p-4 rounded-lg border border-green-100">
          <p className="text-xs text-green-700 uppercase tracking-wide">Stok Sekarang</p>
          <p className="text-2xl font-bold text-green-800">{totalCurrent.toLocaleString("id-ID")}</p>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-100">
          <p className="text-xs text-purple-700 uppercase tracking-wide">Selisih</p>
          <p className="text-2xl font-bold text-purple-800">
            {(totalCurrent - totalInitial) >= 0 ? "+" : ""}{(totalCurrent - totalInitial).toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      {/* TABLE */}
      <Table
        columns={columns}
        renderRow={(item) => (
          <tr className="border-t border-gray-100 hover:bg-gray-50">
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