import React, { useEffect, useRef, useState } from "react";
import { Menu, Moon, SlidersHorizontal, Sun } from "lucide-react";
import type { BootstrapPayload, RegionPreset, UserProfile } from "../types";

interface TopProfileBarProps {
  profile: UserProfile;
  onChangeProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  scenarios: BootstrapPayload["scenarios"];
  darkMode: boolean;
  onToggleDark: () => void;
  onOpenMobileNav: () => void;
  pageTitle: string;
  pageSubtitle: string;
  hideS1Controls?: boolean;
  isolatedModeLabel?: string;
  isolatedModeTone?: "violet" | "sky" | "emerald";
}

const REGION_OPTIONS: RegionPreset[] = [
  "Semua Indonesia",
  "Khusus Kalimantan",
  "Luar Jawa",
  "Jawa & DKI",
];

const JALUR_OPTIONS = [
  "Umum",
  "Lulusan Terbaik (Cumlaude)",
  "Putra/Putri Papua",
  "Penyandang Disabilitas",
];

export const TopProfileBar: React.FC<TopProfileBarProps> = ({
  profile,
  onChangeProfile,
  scenarios,
  darkMode,
  onToggleDark,
  onOpenMobileNav,
  pageTitle,
  pageSubtitle,
  hideS1Controls = false,
  isolatedModeLabel,
  isolatedModeTone = "emerald",
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const toggleJalur = (jalur: string) => {
    onChangeProfile((prev) => {
      const exists = prev.eligibleJalur.includes(jalur);
      const next = exists
        ? prev.eligibleJalur.filter((j) => j !== jalur)
        : [...prev.eligibleJalur, jalur];
      return {
        ...prev,
        eligibleJalur: next.length > 0 ? next : ["Umum"],
      };
    });
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Buka navigasi"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
              {pageTitle}
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {pageSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hideS1Controls ? (
            <span
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                isolatedModeTone === "violet"
                  ? "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
                  : isolatedModeTone === "sky"
                    ? "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
            >
              {isolatedModeLabel ?? "Mode Terpisah: SMK TKR & SLTA Umum (100% Live SSCASN)"}
            </span>
          ) : (
            <>
              {/* Target SKD */}
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/80">
            <span className="font-medium text-slate-500 dark:text-slate-400">Target SKD</span>
            <input
              type="number"
              min={280}
              max={500}
              step={5}
              value={profile.targetSkd}
              onChange={(e) => {
                const val = Math.min(500, Math.max(280, Number(e.target.value) || 400));
                onChangeProfile((p) => ({ ...p, targetSkd: val }));
              }}
              className="w-14 bg-transparent font-mono font-semibold text-slate-900 focus:outline-none tabular-nums dark:text-white"
            />
          </label>

          {/* IPK */}
          <label className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/80">
            <span className="font-medium text-slate-500 dark:text-slate-400">IPK</span>
            <input
              type="number"
              min={2.5}
              max={4.0}
              step={0.05}
              value={profile.userIpk}
              onChange={(e) => {
                const val = Math.min(4.0, Math.max(2.5, Number(e.target.value) || 3.2));
                onChangeProfile((p) => ({ ...p, userIpk: val }));
              }}
              className="w-12 bg-transparent font-mono font-semibold text-slate-900 focus:outline-none tabular-nums dark:text-white"
            />
          </label>

          {/* Wilayah */}
          <select
            value={profile.regionPreset}
            onChange={(e) =>
              onChangeProfile((p) => ({ ...p, regionPreset: e.target.value as RegionPreset }))
            }
            aria-label="Filter wilayah utama"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
          >
            {REGION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          {/* Popover Profil & Skenario */}
          <div className="relative" ref={popRef}>
            <button
              type="button"
              onClick={() => setPopoverOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                popoverOpen
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Syarat & Model</span>
            </button>

            {popoverOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-elevated z-40 dark:border-slate-700 dark:bg-slate-900">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Jalur & Syarat Berkas
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {JALUR_OPTIONS.map((j) => {
                    const active = profile.eligibleJalur.includes(j);
                    return (
                      <button
                        key={j}
                        type="button"
                        onClick={() => toggleJalur(j)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {j}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                    <span>Saya punya TOEFL / IELTS aktif</span>
                    <input
                      type="checkbox"
                      checked={profile.hasToefl}
                      onChange={(e) =>
                        onChangeProfile((p) => ({ ...p, hasToefl: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                    <span>Saya punya Sertifikat IT resmi</span>
                    <input
                      type="checkbox"
                      checked={profile.hasCertIt}
                      onChange={(e) =>
                        onChangeProfile((p) => ({ ...p, hasCertIt: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                    <span>Kampus/Prodi Akreditasi Unggul (A)</span>
                    <input
                      type="checkbox"
                      checked={profile.akredA}
                      onChange={(e) =>
                        onChangeProfile((p) => ({ ...p, akredA: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                  </label>
                </div>

                <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Skenario Asumsi CPNS 2026
                  </div>
                  <select
                    value={profile.scenario}
                    onChange={(e) =>
                      onChangeProfile((p) => ({
                        ...p,
                        scenario: e.target.value as UserProfile["scenario"],
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {Object.entries(scenarios).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <label className="mt-2.5 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                    <span>Efek UI SSCASN, Medsos & Full CAT</span>
                    <input
                      type="checkbox"
                      checked={profile.enableBehavioral}
                      onChange={(e) =>
                        onChangeProfile((p) => ({ ...p, enableBehavioral: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                  </label>
                  <label className="mt-2 flex items-start justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <span>
                      Kalibrasi Live BKN (11 Des 2026)
                      <span className="block text-[10px] text-slate-400">
                        Progress-Adjusted Bayesian + Redaman Lag Submit
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={profile.enableLiveBkn ?? true}
                      onChange={(e) =>
                        onChangeProfile((p) => ({ ...p, enableLiveBkn: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
            </>
          )}

          {/* Toggle Light/Dark */}
          <button
            type="button"
            onClick={onToggleDark}
            aria-label="Ganti tema Light atau Dark"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
