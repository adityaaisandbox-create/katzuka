"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import HamburgerMenu from "@/components/HamburgerMenu";

type HargaStockComponent = {
  stockId: number;
  stock_name: string;
  stock_unit: string;
  stock_qty: number;
  stock_type: string;
  qty: number;
};

type Harga = {
  id: number;
  nama: string;
  harga: number;
  satuan: string;
  isi: number;
  tipe: string;
  isActive: number;
  stocks: HargaStockComponent[];
};

type Stock = {
  id: number;
  name: string;
  category: string;
  type: string;
  unit: string;
  current_qty: number;
  initial_qty: number;
  isActive: number;
};

type Shift = {
  id: number;
  shift_number: number;
  status: "open" | "closed";
};

type Produk = {
  id: string;
  nama: string;
  harga: number;
  isi: string;
  hargaId: number;
  stockComponents: HargaStockComponent[];
  current_qty: number;
  initial_qty: number;
  category: string;
  type: "stock" | "non_stock";
};

type ItemTransaksi = {
  hargaId: number;
  stockComponents: HargaStockComponent[];
  name: string;
  category: string;
  type: "stock" | "non_stock";
  qty: number;
  unit_price: number;
  override_price?: number;
  discount_reason?: string;
};

const METODE = ["QRIS", "Cash", "ShopeePay", "Dana", "GoPay"] as const;
type Metode = (typeof METODE)[number];

const rupiah = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

function waktuWib() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const p: Record<string, string> = {};
  parts.forEach((x) => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

function tanggalWib() {
  return new Date()
    .toLocaleString("en-CA", { timeZone: "Asia/Jakarta" })
    .split(",")[0];
}

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.message || body.error || `HTTP ${res.status}`);
    }
    return body as T;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default function PosPage() {
  const [shift, setShift] = useState<Shift | null>(null);
  const [produk, setProduk] = useState<Produk[]>([]);
  const [consumables, setConsumables] = useState<Stock[]>([]);
  
  // cart: key = produk id, value = { qty, override_price, discount_reason }
  const [cart, setCart] = useState<Record<string, { qty: number; override_price?: number; discount_reason?: string }>>({});
  const [tambahan, setTambahan] = useState<Record<number, number>>({});
  const [metode, setMetode] = useState<Metode>("Cash");
  const [loading, setLoading] = useState(true);
  const [membukaShift, setMembukaShift] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [showResume, setShowResume] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<{
    invoiceId: string; total: number; metode: Metode; items: ItemTransaksi[];
  } | null>(null);

  // Track which items have override price section expanded
  const [expandedOverride, setExpandedOverride] = useState<Record<string, boolean>>({});

  // Resume modal state
  const [paidAmount, setPaidAmount] = useState<string>("");
  const [discrepancyNote, setDiscrepancyNote] = useState<string>("");

  const muatData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [shiftRes, hargaRes, stockRes] = await Promise.all([
        jsonFetch<{ data: { current: Shift | null } }>("/api/shifts"),
        jsonFetch<{ data: Harga[] }>("/api/harga"),
        jsonFetch<{ data: Stock[] }>("/api/stock"),
      ]);
      setShift(shiftRes.data.current);
      const stok = stockRes.data;
      const cariStok = (id: number) => stok.find((s) => s.id === id);
      const daftar: Produk[] = hargaRes.data
        .filter((h) => h.isActive)
        .map((h) => {
          const nonStock = h.tipe === "non-stock";
          const stockComponents = nonStock
            ? []
            : (h.stocks || []).map((sc) => ({
                stockId: sc.stockId,
                stock_name: sc.stock_name,
                stock_unit: sc.stock_unit,
                stock_qty: sc.stock_qty,
                stock_type: sc.stock_type,
                qty: sc.qty,
              }));
          const current_qty = stockComponents.length
            ? Math.min(...stockComponents.map((sc) => Math.floor(sc.stock_qty / sc.qty)))
            : 0;
          return {
            id: String(h.id),
            nama: h.nama,
            harga: h.harga,
            isi: `${h.isi} ${h.satuan}`,
            hargaId: h.id,
            stockComponents,
            current_qty,
            initial_qty: 0,
            category: "produk",
            type: nonStock ? "non_stock" : "stock",
          };
        });
      setProduk(daftar);
      setConsumables(stok.filter((s) => s.category === "consumable" && s.isActive));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { muatData(); }, [muatData]);

  const bukaShift = async () => {
    setMembukaShift(true);
    setError(null);
    try {
      await jsonFetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "open", opened_by: "admin" }),
      });
      await muatData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuka shift");
    } finally {
      setMembukaShift(false);
    }
  };

  const items = useMemo<ItemTransaksi[]>(() => {
    const hasil: ItemTransaksi[] = [];
    Object.entries(cart).forEach(([id, cartItem]) => {
      if (cartItem.qty <= 0) return;
      const p = produk.find((x) => x.id === id);
      if (!p) return;
      hasil.push({
        hargaId: p.hargaId,
        stockComponents: p.stockComponents,
        name: p.nama,
        category: p.category,
        type: p.type,
        qty: cartItem.qty,
        unit_price: p.harga,
        override_price: cartItem.override_price,
        discount_reason: cartItem.discount_reason,
      });
    });
    consumables.forEach((c) => {
      const qty = tambahan[c.id] || 0;
      if (qty <= 0) return;
      hasil.push({
        hargaId: 0,
        stockComponents: [{ stockId: c.id, stock_name: c.name, stock_unit: c.unit, stock_qty: c.current_qty, stock_type: c.type, qty: 1 }],
        name: c.name,
        category: "consumable",
        type: "stock",
        qty,
        unit_price: 0,
      });
    });
    return hasil;
  }, [cart, produk, consumables, tambahan]);

  // final_price = override_price ?? unit_price
  const getFinalPrice = (item: ItemTransaksi) => item.override_price ?? item.unit_price;
  
  const total = useMemo(
    () => items.reduce((s, i) => s + i.qty * getFinalPrice(i), 0),
    [items]
  );

  const paidAmountNum = parseFloat(paidAmount) || 0;
  const discrepancy = paidAmountNum - total;
  const isPartial = paidAmountNum > 0 && paidAmountNum < total;

  const tambah = (id: string) =>
    setCart((c) => ({ ...c, [id]: { ...(c[id] || { qty: 0 }), qty: (c[id]?.qty || 0) + 1 } }));

  const kurang = (id: string) =>
    setCart((c) => {
      const next = { ...c };
      const q = (next[id]?.qty || 0) - 1;
      if (q <= 0) delete next[id]; else next[id] = { ...next[id]!, qty: q };
      return next;
    });

  const setOverridePrice = (id: string, price: number, reason?: string) =>
    setCart((c) => ({ ...c, [id]: { ...(c[id] || { qty: 1 }), override_price: price, discount_reason: reason } }));

  const clearOverridePrice = (id: string) =>
    setCart((c) => {
      const next = { ...c };
      if (next[id]) {
        next[id] = { ...next[id], override_price: undefined, discount_reason: undefined };
      }
      return next;
    });

  const tambahConsumabel = (id: number) =>
    setTambahan((t) => ({ ...t, [id]: (t[id] || 0) + 1 }));

  const kurangConsumabel = (id: number) =>
    setTambahan((t) => {
      const next = { ...t };
      const q = (next[id] || 0) - 1;
      if (q <= 0) delete next[id]; else next[id] = q;
      return next;
    });

  const nomorInvoice = async () => {
    const tanggal = tanggalWib().replace(/-/g, "");
    const prefix = `TX-${tanggal}-`;
    const res = await jsonFetch<{ data: { invoiceId: string }[] }>("/api/penjualan");
    const angka = res.data
      .map((t) => t.invoiceId)
      .filter((id) => id.startsWith(prefix))
      .map((id) => parseInt(id.slice(prefix.length), 10))
      .filter((n) => !Number.isNaN(n));
    const berikutnya = (angka.length ? Math.max(...angka) : 0) + 1;
    return `${prefix}${String(berikutnya).padStart(3, "0")}`;
  };

  const bukaResume = () => {
    if (!items.length) { setError("Minimal 1 produk harus dipilih"); return; }
    setError(null);
    setPaidAmount(String(total));
    setDiscrepancyNote("");
    setShowResume(true);
  };

  const simpan = async () => {
    if (!items.length) { setError("Minimal 1 produk harus dipilih"); return; }
    if (!shift) { setError("Shift tidak ditemukan"); return; }
    setMenyimpan(true);
    setError(null);
    try {
      const invoiceId = await nomorInvoice();
      const finalTotal = total;
      const finalPaid = paidAmountNum || finalTotal;
      const finalDiscrepancy = finalPaid - finalTotal;
      const status = finalDiscrepancy < 0 ? "partial" : "completed";

      const payload = {
        invoiceId,
        customer: "Adit",
        waktu: waktuWib(),
        phone: "-",
        payment_method: metode,
        address: "Gerai Nino (WIB)",
        total: finalTotal,
        paid_amount: finalPaid,
        discrepancy: finalDiscrepancy,
        discrepancy_note: discrepancyNote || (finalDiscrepancy < 0 ? `Kurang bayar: ${rupiah(Math.abs(finalDiscrepancy))}` : undefined),
        photo: null,
        items: items.map(i => ({
          ...i,
          final_price: getFinalPrice(i),
        })),
        shiftId: shift.id,
        status,
      };
      await jsonFetch("/api/penjualan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const cek = await jsonFetch<{ data: { invoiceId: string }[] }>("/api/penjualan");
      if (!cek.data.some((t) => t.invoiceId === invoiceId)) {
        throw new Error("Transaksi tersimpan tetapi tidak ditemukan saat verifikasi");
      }
      setSukses({ invoiceId, total: finalTotal, metode, items });
      setCart({});
      setTambahan({});
      setShowResume(false);
      setPaidAmount("");
      setDiscrepancyNote("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan transaksi");
      setShowResume(false);
    } finally {
      setMenyimpan(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-sm text-gray-500">Memuat data kasir...</p>
      </main>
    );
  }

  if (sukses) {
    return (
      <main className="min-h-screen bg-slate-50 flex justify-center">
        <div className="w-full max-w-md bg-white min-h-screen p-5">
          <div className="text-center pt-8">
            <div className="mx-auto w-14 h-14 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-3xl">
              ✓
            </div>
            <h1 className="text-xl font-bold mt-4">{rupiah(sukses.total)}</h1>
            <p className="text-xs text-gray-500 mt-1 font-mono">
              {sukses.invoiceId} · {sukses.metode}
            </p>
          </div>
          <div className="border border-gray-200 rounded-xl p-4 mt-6 text-sm">
            {sukses.items.map((i, n) => (
              <div key={n} className="flex justify-between py-1">
                <span>{i.name} × {i.qty}</span>
                <span>{rupiah((i.override_price ?? i.unit_price) * i.qty)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t mt-2 pt-3 font-bold">
              <span>Total</span><span>{rupiah(sukses.total)}</span>
            </div>
          </div>
          <button
            onClick={() => { setSukses(null); muatData(); }}
            className="w-full mt-6 min-h-12 rounded-xl bg-indigo-700 text-white font-semibold"
          >
            Transaksi Baru
          </button>
          <Link href="/transaksi" className="block text-center text-sm text-indigo-700 mt-4">
            Lihat Data Transaksi
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 flex justify-center">
      <div className="w-full max-w-md bg-white min-h-screen flex flex-col pb-28">
        <header className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <HamburgerMenu role="admin" />
              <h1 className="font-bold text-base">Gerai Nino</h1>
            </div>
            <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
              shift ? "bg-sky-100 text-sky-800" : "bg-red-100 text-red-700"
            }`}>
              {shift ? `Shift ${shift.shift_number} · Buka` : "Shift Tutup"}
            </span>
          </div>
        </header>

        <div className="px-4 pt-4 flex-1">
          {error && (
            <div className="bg-red-50 text-red-700 text-sm rounded-lg p-3 mb-4">
              {error}
              <button onClick={() => setError(null)} className="float-right font-bold">×</button>
            </div>
          )}

          {!shift ? (
            <div className="text-center py-16">
              <h2 className="font-semibold text-lg">Shift belum dibuka</h2>
              <p className="text-sm text-gray-500 mt-2">
                Buka shift dulu sebelum mencatat transaksi.
              </p>
              <button
                onClick={bukaShift}
                disabled={membukaShift}
                className="mt-5 px-5 min-h-11 rounded-xl bg-indigo-700 text-white font-semibold disabled:opacity-50"
              >
                {membukaShift ? "Membuka..." : "Buka Shift"}
              </button>
            </div>
          ) : (
            <>
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">
                Pilih produk
              </p>
              <div className="grid grid-cols-2 gap-2">
                {produk.map((p) => {
                  // Determine group from product name (first word)
                  const group = p.nama.split(" ")[0].toLowerCase();
                  const groupColors: Record<string, string> = {
                    dimsum: "bg-pink-50 border-pink-200",
                    donat: "bg-amber-50 border-amber-200",
                    nasi: "bg-emerald-50 border-emerald-200",
                    rice: "bg-sky-50 border-sky-200",
                    tim: "bg-emerald-50 border-emerald-200",
                  };
                  const cardClass = groupColors[group] || "bg-white border-gray-200";
                  const badgeClass: Record<string, string> = {
                    dimsum: "bg-pink-100 text-pink-800",
                    donat: "bg-amber-100 text-amber-800",
                    nasi: "bg-emerald-100 text-emerald-800",
                    rice: "bg-sky-100 text-sky-800",
                    tim: "bg-emerald-100 text-emerald-800",
                  };
                  const badgeBg = badgeClass[group] || "bg-indigo-100 text-indigo-800";

                  return (
                    <button
                      key={p.id}
                      onClick={() => tambah(p.id)}
                      className={`border rounded-xl p-3 text-left min-h-20 active:scale-[.98] relative ${cardClass}`}
                    >
                      {p.type === "stock" && p.current_qty > 0 && (
                        <span className={`absolute top-2 right-2 w-6 h-5 rounded text-[10px] font-bold flex items-center justify-center ${badgeBg}`}>
                          {p.current_qty}
                        </span>
                      )}
                      <span className="block text-sm font-semibold leading-tight">{p.nama}</span>
                      <span className="block text-sm font-bold text-indigo-700 mt-1">
                        {rupiah(p.harga)}
                      </span>
                      <span className="block text-[11px] text-gray-500">{p.isi}</span>
                      <span className="absolute bottom-2 right-2 text-[10px] font-medium text-gray-400 capitalize">{group}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 border border-gray-200 rounded-xl p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">
                  Keranjang
                </p>
                {items.filter((i) => i.category === "produk").length === 0 ? (
                  <p className="text-sm text-gray-400 py-3">Belum ada item.</p>
                ) : (
                  items.filter((i) => i.category === "produk").map((i, n) => {
                    const pid = produk.find((p) => p.nama === i.name)?.id ?? "";
                    const cartItem = cart[pid];
                    const finalPrice = getFinalPrice(i);
                    const hasOverride = cartItem?.override_price !== undefined;
                    return (
                      <div key={n} className="py-2 border-b border-gray-100 last:border-0">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="flex-1">
                            <p className="text-sm font-medium">{i.name}</p>
                            <p className="text-xs text-gray-500">
                              {hasOverride
                                ? `Harga: ${rupiah(finalPrice)} (diskon: ${rupiah(i.unit_price - finalPrice)})`
                                : `Harga: ${rupiah(i.unit_price)}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button onClick={() => kurang(pid)}
                              className="w-7 h-7 rounded-lg border border-gray-200 bg-gray-50 font-bold text-sm">−</button>
                            <span className="text-sm font-bold w-6 text-center">{i.qty}</span>
                            <button onClick={() => tambah(pid)}
                              className="w-7 h-7 rounded-lg border border-gray-200 bg-gray-50 font-bold text-sm">+</button>
                            {/* Toggle override price button */}
                            <button
                              onClick={() => setExpandedOverride((prev) => ({ ...prev, [pid]: !prev[pid] }))}
                              className={`w-7 h-7 rounded-lg border border-gray-200 bg-gray-50 font-bold text-xs flex items-center justify-center ${expandedOverride[pid] ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'text-gray-500'}`}
                              title="Atur Harga"
                            >
                              ₱
                            </button>
                          </div>
                        </div>
                        {/* Override price input - only show when expanded */}
                        {expandedOverride[pid] && (
                          <div className="flex items-center gap-2">
                            <label className="text-[10px] text-gray-500 w-16">Harga</label>
                            <input
                              type="number"
                              value={cartItem?.override_price ?? ""}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0;
                                if (val > 0 && val !== i.unit_price) {
                                  setOverridePrice(pid, val, "Manual");
                                } else if (val === 0 || val === i.unit_price) {
                                  clearOverridePrice(pid);
                                }
                              }}
                              placeholder={String(i.unit_price)}
                              min="0"
                              max="9999999"
                              className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                            {hasOverride && (
                              <button
                                onClick={() => clearOverridePrice(pid)}
                                className="text-red-500 text-xs px-2"
                                title="Reset ke harga standar"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        )}
                        {/* Discount reason input - only show when expanded and has override */}
                        {expandedOverride[pid] && hasOverride && (
                          <div className="flex items-center gap-2 mt-1">
                            <label className="text-[10px] text-gray-500 w-16">Alasan</label>
                            <input
                              type="text"
                              value={cartItem?.discount_reason ?? ""}
                              onChange={(e) => {
                                if (cartItem?.override_price) {
                                  setOverridePrice(pid, cartItem.override_price, e.target.value);
                                }
                              }}
                              placeholder="GoFood, diskon, dll"
                              className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                          </div>
                        )}
                        {expandedOverride[pid] && !hasOverride && (
                          <p className="text-xs text-gray-400 ml-16 mt-1">Isi harga untuk override, kosongkan untuk reset</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">
                  Consumabel
                </p>
                <div className="flex flex-wrap gap-2">
                  {consumables.map((c) => {
                    const qty = tambahan[c.id] || 0;
                    return (
                      <div
                        key={c.id}
                        className={`min-h-10 px-3 rounded-full border text-xs flex items-center gap-2 ${
                          qty > 0
                            ? "bg-indigo-50 border-indigo-300 text-indigo-800 font-bold"
                            : "bg-gray-50 border-gray-200 text-gray-500"
                        }`}
                      >
                        <button onClick={() => tambahConsumabel(c.id)} className="py-2">
                          {c.name}{qty > 0 ? ` ×${qty}` : ""}
                        </button>
                        {qty > 0 && (
                          <button onClick={() => kurangConsumabel(c.id)} className="font-bold px-1">−</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 border-t border-gray-200 pt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">
                  Pembayaran
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {METODE.map((m) => (
                    <button
                      key={m}
                      onClick={() => setMetode(m)}
                      className={`min-h-11 rounded-lg border text-sm font-semibold ${
                        metode === m
                          ? "bg-sky-50 border-sky-500 text-sky-800"
                          : "bg-gray-50 border-gray-200 text-gray-600"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {shift && (
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-gray-200 px-4 py-3 z-20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-500">Total</span>
              <span className="text-xl font-extrabold">{rupiah(total)}</span>
            </div>
            <button
              onClick={bukaResume}
              disabled={items.length === 0}
              className="w-full min-h-12 rounded-xl bg-indigo-700 text-white font-bold disabled:bg-gray-300"
            >
              Lihat Resume
            </button>
          </div>
        )}

        {showResume && (
          <div className="fixed inset-0 z-30 bg-black/40 flex items-end justify-center">
            <div className="w-full max-w-md bg-white rounded-t-2xl p-5 max-h-[85vh] overflow-auto">
              <h2 className="text-base font-bold">Resume Transaksi</h2>
              <p className="text-xs text-gray-500 mt-1">Periksa sebelum menyimpan.</p>
              <div className="mt-4 border border-gray-200 rounded-xl p-3 text-sm">
                {items.map((i, n) => (
                  <div key={n} className="flex justify-between py-1">
                    <span>{i.name} × {i.qty}</span>
                    <span>{rupiah(getFinalPrice(i) * i.qty)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t mt-2 pt-3 text-base font-extrabold">
                  <span>Total</span><span>{rupiah(total)}</span>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                Metode bayar: <span className="font-semibold text-gray-800">{metode}</span>
              </p>

              {/* Payment section */}
              <div className="mt-4 space-y-3 border-t pt-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Total Tagihan</label>
                  <div className="text-xl font-bold text-gray-800">{rupiah(total)}</div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Uang Diterima</label>
                  <input
                    type="number"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    min="0"
                    max="99999999"
                    className="w-full text-lg border border-gray-300 rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Masukkan nominal"
                  />
                </div>
                <div className={`p-3 rounded-lg ${discrepancy < 0 ? "bg-red-50 border border-red-200" : discrepancy > 0 ? "bg-green-50 border border-green-200" : "bg-gray-50 border border-gray-200"}`}>
                  <div className="flex justify-between text-sm">
                    <span>Selisih</span>
                    <span className="font-bold">{discrepancy < 0 ? "−" : "+"}{rupiah(Math.abs(discrepancy))}</span>
                  </div>
                  {discrepancy < 0 && (
                    <p className="text-xs text-red-700 mt-1">Status: <span className="font-semibold">Partial (Piutang)</span></p>
                  )}
                  {discrepancy === 0 && (
                    <p className="text-xs text-green-700 mt-1">Status: <span className="font-semibold">Lunas</span></p>
                  )}
                  {discrepancy > 0 && (
                    <p className="text-xs text-green-700 mt-1">Status: <span className="font-semibold">Kembalian</span></p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Catatan (opsional)</label>
                  <input
                    type="text"
                    value={discrepancyNote}
                    onChange={(e) => setDiscrepancyNote(e.target.value)}
                    placeholder="Alasan kurang bayar, GoFood fee, dll"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex gap-2 mt-5">
                <button
                  onClick={() => { setShowResume(false); setPaidAmount(""); setDiscrepancyNote(""); }}
                  disabled={menyimpan}
                  className="flex-1 min-h-12 rounded-xl border border-gray-200 font-semibold"
                >
                  Batal
                </button>
                <button
                  onClick={simpan}
                  disabled={menyimpan}
                  className="flex-1 min-h-12 rounded-xl bg-indigo-700 text-white font-bold disabled:bg-gray-300"
                >
                  {menyimpan ? "Menyimpan..." : "Simpan Transaksi"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}