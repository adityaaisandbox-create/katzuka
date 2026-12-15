"use client";

import Pagination from "@/components/Pagination";
import Table from "@/components/Table";
import TableSearch from "@/components/TableSearch";
import DateRangePicker from "@/components/DateRangePicker";
import { useState, useEffect, useMemo } from "react";
import { usePenjualan, type Penjualan, type PenjualanItem } from "@/hooks/usePenjualan";
import { getJakartaToday } from "@/lib/timezone";
import HamburgerMenu from "@/components/HamburgerMenu";

const columns = [
  { header: "Waktu", accessor: "waktu" },
  { header: "Customer", accessor: "customer" },
  { header: "Produk", accessor: "products" },
  { header: "Payment", accessor: "payment_method" },
  { header: "Total", accessor: "total" },
  { header: "Status", accessor: "status" },
];

export default function TransaksiPage() {
  const { data: penjualanData, loading, error, refresh } = usePenjualan(30000, 'all');
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState(() => getJakartaToday());
  const [endDate, setEndDate] = useState(() => getJakartaToday());
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const filteredData = useMemo(() => {
    return penjualanData.filter((item: Penjualan) => {
      const itemDate = item.waktu.split(" ")[0];
      if (startDate && itemDate < startDate) return false;
      if (endDate && itemDate > endDate) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const searchFields = [
          item.customer,
          item.invoiceId || "",
          item.payment_method || "",
          item.status,
          ...item.items.map((i) => i.name),
        ].join(" ").toLowerCase();
        if (!searchFields.includes(term)) return false;
      }
      return true;
    });
  }, [penjualanData, startDate, endDate, searchTerm]);

  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => (b.id || 0) - (a.id || 0));
  }, [filteredData]);

  const totalPages = Math.ceil(sortedData.length / itemsPerPage) || 1;
  const paginatedData = sortedData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [startDate, endDate, searchTerm]);

  const summary = useMemo(() => {
    const totalTransaksi = filteredData.length;
    const cashTotal = filteredData
      .filter((d) => (d.payment_method || "Cash").toLowerCase() === "cash")
      .reduce((sum, d) => sum + d.total, 0);
    const nonCashTotal = filteredData
      .filter((d) => (d.payment_method || "Cash").toLowerCase() !== "cash")
      .reduce((sum, d) => sum + d.total, 0);
    const grandTotal = cashTotal + nonCashTotal;
    return { totalTransaksi, cashTotal, nonCashTotal, grandTotal };
  }, [filteredData]);

  if (loading)
    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-lamaPurple border-t-transparent" />
        </div>
      </div>
    );

  if (error)
    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        <div className="flex items-center justify-center h-64 text-red-500">
          <p>Error loading data: {error}</p>
          <button onClick={refresh} className="ml-4 px-4 py-2 bg-lamaPurple text-white rounded">
            Retry
          </button>
        </div>
      </div>
    );

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <HamburgerMenu role="admin" />
          <h1 className="text-lg font-semibold">Transaksi</h1>
        </div>
      </div>

      {/* FILTERS */}
      <div className="flex flex-col md:flex-row items-center gap-4 mb-4">
        <TableSearch value={searchTerm} onChange={setSearchTerm} placeholder="Cari customer, invoice, produk..." />
        <DateRangePicker
          startDate={startDate}
          endDate={endDate}
          onChange={(start, end) => {
            setStartDate(start);
            setEndDate(end);
          }}
        />
        <button onClick={refresh} className="w-8 h-8 flex items-center justify-center rounded-full bg-lamaYellow" title="Refresh">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
        </button>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
          <p className="text-xs text-blue-700 uppercase tracking-wide">Jumlah Transaksi</p>
          <p className="text-2xl font-bold text-blue-800">{summary.totalTransaksi}</p>
        </div>
        <div className="bg-green-50 p-4 rounded-lg border border-green-100">
          <p className="text-xs text-green-700 uppercase tracking-wide">Total Cash</p>
          <p className="text-2xl font-bold text-green-800">Rp {summary.cashTotal.toLocaleString()}</p>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-100">
          <p className="text-xs text-purple-700 uppercase tracking-wide">Total Non-Cash</p>
          <p className="text-2xl font-bold text-purple-800">Rp {summary.nonCashTotal.toLocaleString()}</p>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
          <p className="text-xs text-gray-700 uppercase tracking-wide">Grand Total</p>
          <p className="text-2xl font-bold text-gray-800">Rp {summary.grandTotal.toLocaleString()}</p>
        </div>
      </div>

      {/* TABLE */}
      <Table
        columns={columns}
        renderRow={(item: Penjualan) => (
          <tr key={item.id} className="border-t border-gray-100 hover:bg-gray-50">
            <td className="p-2">{item.waktu}</td>
            <td className="p-2">{item.customer}</td>
            <td className="p-2">{item.items.map((i) => `${i.name} (${i.qty})`).join(", ")}</td>
            <td className="p-2">
              <span className="px-2 py-1 text-xs rounded-full bg-lamaSky/20 text-lamaSky font-medium">
                {item.payment_method || "Cash"}
              </span>
            </td>
            <td className="p-2 text-right">Rp {item.total.toLocaleString()}</td>
            <td className="p-2">
              <span className={`px-2 py-1 text-xs rounded-full ${
                item.status === "completed" ? "bg-green-100 text-green-700" :
                item.status === "cancelled" ? "bg-red-100 text-red-700" :
                "bg-yellow-100 text-yellow-700"
              }`}>
                {item.status}
              </span>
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