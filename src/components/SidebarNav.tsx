import React from "react";
import {
  Award,
  Brain,
  Briefcase,
  Building2,
  Database,
  FlaskConical,
  GitCompareArrows,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import type { BootstrapPayload, NavTab } from "../types";

interface SidebarNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  shortlistCount: number;
  unmappedCount: number;
  psikologiTotalSeats?: number;
  manajemenTotalSeats?: number;
  smkTotalSeats?: number;
  liveMeta?: BootstrapPayload["live_meta"];
  isSyncing: boolean;
  onSyncSscasn: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onSelectTab,
  shortlistCount,
  unmappedCount,
  psikologiTotalSeats = 0,
  manajemenTotalSeats = 0,
  smkTotalSeats = 0,
  liveMeta,
  isSyncing,
  onSyncSscasn,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string | number;
    badgeTone?: "indigo" | "amber";
  }> = [
    { id: "recommendations", label: "Rekomendasi", icon: Award },
    {
      id: "compare",
      label: "Bandingkan",
      icon: GitCompareArrows,
      badge: shortlistCount > 0 ? shortlistCount : undefined,
      badgeTone: "indigo",
    },
    { id: "agencies", label: "24 Instansi 2026", icon: Building2 },
    { id: "regions", label: "Wilayah & Kalimantan", icon: MapPin },
    { id: "simulator", label: "Simulator SSCASN", icon: FlaskConical },
    {
      id: "datacenter",
      label: "Pusat Data & Model",
      icon: Database,
      badge: unmappedCount > 0 ? unmappedCount : undefined,
      badgeTone: "amber",
    },
  ];

  const content = (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.9} />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              CPNS 2026 Radar
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              S-1 Ilmu Komputer · Pusat
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden dark:hover:bg-slate-800"
          aria-label="Tutup menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2.5 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      item.badgeTone === "amber"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-2.5 pb-1 px-3">
            <div className="border-t border-slate-100 pt-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
              Program Studi &amp; Jalur Lain
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onSelectTab("psikologi");
              onCloseMobile();
            }}
            className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === "psikologi"
                ? "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Brain
                className={`h-4 w-4 transition-colors ${
                  activeTab === "psikologi"
                    ? "text-violet-600 dark:text-violet-400"
                    : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                }`}
              />
              <span>S-1 Psikologi</span>
            </span>
            {psikologiTotalSeats > 0 && (
              <span className="rounded-full bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-800 tabular-nums dark:bg-violet-500/20 dark:text-violet-300">
                {(psikologiTotalSeats / 1000).toFixed(1)}k
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectTab("manajemen");
              onCloseMobile();
            }}
            className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === "manajemen"
                ? "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Briefcase
                className={`h-4 w-4 transition-colors ${
                  activeTab === "manajemen"
                    ? "text-sky-600 dark:text-sky-400"
                    : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                }`}
              />
              <span>S-1 Manajemen</span>
            </span>
            {manajemenTotalSeats > 0 && (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-800 tabular-nums dark:bg-sky-500/20 dark:text-sky-300">
                {(manajemenTotalSeats / 1000).toFixed(1)}k
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectTab("smk");
              onCloseMobile();
            }}
            className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === "smk"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Wrench
                className={`h-4 w-4 transition-colors ${
                  activeTab === "smk"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                }`}
              />
              <span>SMK TKR / SLTA</span>
            </span>
            {smkTotalSeats > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 tabular-nums dark:bg-emerald-500/20 dark:text-emerald-300">
                {(smkTotalSeats / 1000).toFixed(1)}k
              </span>
            )}
          </button>
      </nav>

      <div className="shrink-0 p-3 border-t border-slate-100 dark:border-slate-800/80">
        <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/80 dark:bg-slate-800/60 dark:ring-slate-700/60">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Portal SSCASN Live
            </span>
            <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {liveMeta?.total_live_agencies ?? 0}/24
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {liveMeta?.s1_ilkom_rows ?? 0} formasi ·{" "}
            <span className="font-semibold">
              {(liveMeta?.s1_ilkom_kebutuhan ?? 0).toLocaleString("id-ID")}
            </span>{" "}
            kursi
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {liveMeta?.fetched_at_wib ?? "Belum disinkronkan"}
          </div>
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncSscasn}
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            {isSyncing ? "Menarik Data BKN..." : "Sync Live SSCASN"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {content}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 h-full w-64 max-w-xs">{content}</aside>
        </div>
      )}
    </>
  );
};
