"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  RotateCcw,
  Phone,
  Mail,
  MapPin,
  LayoutDashboard,
} from "lucide-react";

export type PolicySlug = "privacy" | "terms" | "refund";

interface LegalPolicyShellProps {
  activePolicy: PolicySlug;
  title: string;
  subtitle: string;
  lastUpdated: string;
  children: React.ReactNode;
}

const POLICY_TABS: Array<{
  id: PolicySlug;
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: "privacy",
    label: "Privacy Policy",
    href: "/privacy-policy",
    icon: ShieldCheck,
  },
  {
    id: "terms",
    label: "Terms & Conditions",
    href: "/terms-and-conditions",
    icon: FileText,
  },
  {
    id: "refund",
    label: "Refund & Cancellation",
    href: "/refund-cancellation-policy",
    icon: RotateCcw,
  },
];

function LegalPolicyShellInner({
  activePolicy,
  title,
  subtitle,
  lastUpdated,
  children,
}: LegalPolicyShellProps) {
  const searchParams = useSearchParams();
  const fromDashboard = searchParams.get("from") === "dashboard";
  const backHref = fromDashboard ? "/dashboard" : "/";
  const backLabel = fromDashboard ? "Back to Customer Dashboard" : "Back to Home";
  const suffix = fromDashboard ? "?from=dashboard" : "";

  return (
    <div className="min-h-screen bg-[#f5e3cd] text-black font-sans antialiased flex flex-col">
      {/* Top Branded Header */}
      <header className="sticky top-0 z-30 bg-[#f5e3cd]/95 backdrop-blur-md border-b-2 border-black">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <Link
            href={backHref}
            className="flex items-center gap-2.5 sm:gap-3 group transition-transform hover:scale-105"
          >
            <div className="p-1 rounded-xl border-2 bg-[#FFF8EE] border-black shadow-[2px_2px_0px_#000000]">
              <Image
                src="/the_q_bowl_logo.png"
                alt="The Q Bowl Logo"
                width={36}
                height={36}
                priority
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain rounded-lg"
              />
            </div>
            <span className="font-outfit text-xl sm:text-2xl font-black uppercase tracking-wider text-black">
              The Q BOWL
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-white hover:bg-[#E5A00D] text-black border-2 border-black font-outfit font-black text-xs uppercase tracking-wider shadow-[2px_2px_0px_#000000] transition-all"
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">{backLabel}</span>
              <span className="sm:hidden">Back</span>
            </Link>
            {!fromDashboard && (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-black hover:bg-zinc-800 text-[#E5A00D] border-2 border-black font-outfit font-black text-xs uppercase tracking-wider shadow-[2px_2px_0px_#E5A00D] transition-all"
              >
                <LayoutDashboard size={14} />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Legal Document Body */}
      <main className="max-w-5xl mx-auto w-full px-4 sm:px-8 py-8 sm:py-10 flex-1 space-y-6">
        {/* Policy Switcher Tabs */}
        <nav
          aria-label="Legal Policy Navigation"
          className="flex flex-wrap items-center gap-2.5"
        >
          {POLICY_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activePolicy === tab.id;
            return (
              <Link
                key={tab.id}
                href={`${tab.href}${suffix}`}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-black font-outfit font-black text-xs uppercase tracking-wider transition-all ${
                  isActive
                    ? "bg-[#E5A00D] text-black shadow-[3px_3px_0px_#000000]"
                    : "bg-white text-zinc-700 hover:bg-[#FFF8EE] hover:text-black"
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Document Card */}
        <article className="bg-[#FFF8EE] rounded-3xl border-3 border-black shadow-[6px_6px_0px_#000000] p-6 sm:p-10 space-y-8">
          <header className="border-b-2 border-black/15 pb-6 space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black text-[#E5A00D] text-[10px] font-black uppercase tracking-widest">
              <span>Official Policy • FSSAI #13624011000123</span>
            </div>
            <h1 className="font-outfit text-2xl sm:text-4xl font-black uppercase tracking-tight text-black">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-700 font-semibold leading-relaxed">
              {subtitle}
            </p>
            <p className="text-[11px] font-mono font-bold text-zinc-500 pt-1">
              Last Updated: {lastUpdated}
            </p>
          </header>

          <div className="space-y-7 text-sm text-zinc-800 leading-relaxed">
            {children}
          </div>

          {/* Support Contact Box */}
          <section className="rounded-2xl border-2 border-black bg-white p-5 space-y-3 shadow-[3px_3px_0px_#000000]">
            <h2 className="font-outfit font-black text-sm uppercase tracking-wider text-black">
              Contact &amp; Grievance Desk
            </h2>
            <p className="text-xs text-zinc-600 font-medium">
              If you have any questions about this policy, your personal data, an order issue, or a refund request, please reach out to The Q Bowl support team:
            </p>
            <div className="flex flex-wrap gap-4 text-xs font-bold text-black pt-1">
              <a
                href="mailto:support@theqbowl.com"
                className="inline-flex items-center gap-1.5 hover:text-[#B47B00]"
              >
                <Mail size={14} className="text-[#E5A00D]" />
                <span>support@theqbowl.com</span>
              </a>
              <a
                href="tel:+919389434343"
                className="inline-flex items-center gap-1.5 hover:text-[#B47B00]"
              >
                <Phone size={14} className="text-[#E5A00D]" />
                <span>+91 93894 34343</span>
              </a>
              <span className="inline-flex items-center gap-1.5 text-zinc-700">
                <MapPin size={14} className="text-[#E5A00D]" />
                <span>Bridge County Canteen Hub, Rajanagaram, Rajamahendravaram, AP</span>
              </span>
            </div>
          </section>
        </article>
      </main>

      {/* Bottom Legal Footer */}
      <footer className="border-t-2 border-black bg-[#E5A00D] text-black py-5">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold">
          <p>© {new Date().getFullYear()} The Q Bowl Kitchen. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link href={`/privacy-policy${suffix}`} className="hover:underline">
              Privacy Policy
            </Link>
            <Link href={`/terms-and-conditions${suffix}`} className="hover:underline">
              Terms &amp; Conditions
            </Link>
            <Link href={`/refund-cancellation-policy${suffix}`} className="hover:underline">
              Refund &amp; Cancellation Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function LegalPolicyShell(props: LegalPolicyShellProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f5e3cd]" />}>
      <LegalPolicyShellInner {...props} />
    </Suspense>
  );
}
