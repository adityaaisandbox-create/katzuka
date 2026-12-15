"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";

export default function HamburgerMenu({ role }: { role: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const menuItems = [
    { href: "/pos", label: "POS / Kasir" },
    { href: "/list/stock-movement", label: "Stok / Inventaris" },
    { href: "/list/penjualan", label: "Transaksi / Penjualan" },
  ];

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex flex-col gap-1.5 p-2 rounded-lg hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-lamaPurple"
        aria-label="Open menu"
        aria-expanded={isOpen}
      >
        <span className={`block w-5 h-0.5 bg-gray-700 transition-all ${isOpen ? "rotate-45 translate-y-1.5" : ""}`} />
        <span className={`block w-5 h-0.5 bg-gray-700 transition-all ${isOpen ? "opacity-0" : ""}`} />
        <span className={`block w-5 h-0.5 bg-gray-700 transition-all ${isOpen ? "-rotate-45 -translate-y-1.5" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-xl z-50 overflow-hidden">
          <div className="py-2">
            {menuItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className="block px-4 py-2 text-sm text-gray-700 hover:bg-lamaPurpleLight hover:text-lamaPurple transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
