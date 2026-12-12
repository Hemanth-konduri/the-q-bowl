"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { CustomerNavbar } from "@/components/dashboard/CustomerNavbar";
import { CustomerSidebar } from "@/components/dashboard/CustomerSidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("qbowl_customer_sidebar_open");
      if (saved !== null) {
        setSidebarOpen(saved === "true");
      }
    } catch (e) {
      console.error(e);
    }

    function handleToggle(e: any) {
      if (e.detail && typeof e.detail.isOpen === "boolean") {
        setSidebarOpen(e.detail.isOpen);
      }
    }

    window.addEventListener("qbowl-sidebar-toggled", handleToggle);
    return () => window.removeEventListener("qbowl-sidebar-toggled", handleToggle);
  }, []);

  return (
    <div className="min-h-screen bg-[#f5e3cd] text-black flex flex-col">
      <CustomerNavbar />
      <div className="flex flex-1 w-full px-4 sm:px-8 lg:px-12">
        {/* Left Side Icon Navigation (Fixed Stationary) */}
        <CustomerSidebar />

        {/* Main Dashboard Content with plenty of comfortable breathing room space */}
        <div
          className={`flex-1 min-w-0 pb-24 md:pb-8 flex flex-col transition-all duration-300 ${sidebarOpen
              ? "pl-0 md:pl-20 lg:pl-28"
              : "pl-0 md:pl-14 lg:pl-20"
            }`}
        >
          <div className="flex-1">{children}</div>

          {/* Customer Dashboard Legal & Policies Footer */}
          <footer className="mt-10 pt-5 pb-2 border-t-2 border-black/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-semibold text-zinc-700">
            <p>© {new Date().getFullYear()} The Q Bowl Kitchen • FSSAI #13624011000123</p>
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5 font-bold text-black">
              <Link href="/privacy-policy?from=dashboard" className="hover:text-[#B47B00] hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms-and-conditions?from=dashboard" className="hover:text-[#B47B00] hover:underline">
                Terms &amp; Conditions
              </Link>
              <Link href="/refund-cancellation-policy?from=dashboard" className="hover:text-[#B47B00] hover:underline">
                Refund &amp; Cancellation Policy
              </Link>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
