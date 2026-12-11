import React, { useMemo, useState } from "react";
import { ArrowRight, Flame, Search, ShieldCheck } from "lucide-react";
import { formatInt, formatPct, formatRatio } from "../api";
import type { OfficialAgencySummary } from "../types";

interface AgenciesViewProps {
  agencies: OfficialAgencySummary[];
  onInspectAgency: (kode: string) => void;
}

export const AgenciesView: React.FC<AgenciesViewProps> = ({
  agencies,
  onInspectAgency,
}) => {
  const [statusFilter, setStatusFilter] = useState<"all" | "live_open" | "projected" | "live_zero">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return agencies.filter((a) => {
      if (statusFilter !== "all" && a.status_kind !== statusFilter) return false;
      if (q) {
        const hay = `${a.kode_instansi} ${a.nama_resmi} ${a.catatan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [agencies, statusFilter, query]);

  const counts = useMemo(
    () => ({
      all: agencies.length,
      live_open: agencies.filter((a) => a.status_kind === "live_open").length,
      projected: agencies.filter((a) => a.status_kind === "projected").length,
      live_zero: agencies.filter((a) => a.status_kind === "live_zero").length,
    }),
    [agencies]
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Direktori Resmi 24 Instansi Pusat CPNS 2026 (Surat BKN No. 7758/2026)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                BPK, BSSN, dan POLRI terverifikasi 0 formasi S-1 Ilmu Komputer di portal live SSCASN. Klik instansi yang membuka Ilkom untuk langsung melihat daftar formasinya.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama / kode instansi..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["all", `Semua (${counts.all})`],
              ["live_open", `Live Ada S-1 Ilkom (${counts.live_open})`],
              ["projected", `Proyeksi Menunggu SSCASN (${counts.projected})`],
              ["live_zero", `Resmi 0 S-1 Ilkom (${counts.live_zero})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === key
                  ? "bg-slate-900 text-white dark:bg-indigo-600"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <th className="py-3 pl-4 pr-2">No</th>
              <th className="px-3 py-3">Instansi</th>
              <th className="px-3 py-3">Status SSCASN 2026</th>
              <th className="px-3 py-3 text-right">Formasi</th>
              <th className="px-3 py-3 text-right">Kursi</th>
              <th className="px-3 py-3">Pelamar &amp; Submit (11 Des)</th>
              <th className="px-3 py-3 text-right">Median Saingan</th>
              <th className="px-3 py-3 text-right">Peluang Max</th>
              <th className="px-3 py-3">Tren &amp; Viral</th>
              <th className="py-3 pl-3 pr-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((ag) => {
              const statusBadge =
                ag.status_kind === "live_open"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : ag.status_kind === "live_zero"
                  ? "bg-slate-100 text-slate-500 ring-1 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-400"
                  : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300";

              const signalTone =
                ag.live_signal_status === "Lonjakan Ekstrem"
                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300"
                  : ag.live_signal_status === "Lebih Ramai"
                  ? "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300"
                  : ag.live_signal_status === "Baru Tayang (Lag Submit)"
                  ? "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300"
                  : ag.live_signal_status === "Lebih Dingin"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-slate-100 text-slate-600 ring-1 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300";

              return (
                <tr key={ag.kode_instansi} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="py-3 pl-4 pr-2 font-mono text-slate-400 tabular-nums">{ag.no}</td>
                  <td className="px-3 py-3 max-w-sm">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {ag.nama_resmi}{" "}
                      <span className="font-mono text-[11px] font-semibold text-slate-400">
                        ({ag.kode_instansi})
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {ag.catatan}
                    </div>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge}`}>
                      {ag.status_label}
                    </span>
                    <div className="mt-1 text-[11px] text-slate-400">{ag.skb_label}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {ag.n_formasi > 0 ? formatInt(ag.n_formasi) : "—"}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {ag.total_kursi > 0 ? formatInt(ag.total_kursi) : "—"}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {ag.live_pelamar != null ? (
                      <div>
                        <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatInt(ag.live_pelamar)}{" "}
                          <span className="font-normal text-slate-400">
                            / {formatInt(ag.live_submit)} sub ({ag.live_submit_conv_pct?.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {ag.live_ratio_interim?.toFixed(1)}x · Bayes {ag.live_bayes_factor?.toFixed(2)}x
                          </span>
                          {ag.live_signal_status && (
                            <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${signalTone}`}>
                              {ag.live_signal_status}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">Belum rilis</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {formatRatio(ag.median_saingan)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatPct(ag.best_prob_skb)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      {ag.trends_status_label}
                    </div>
                    {ag.viral_level !== "normal" && (
                      <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                        <Flame className="h-3 w-3" /> {ag.viral_level.toUpperCase()}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                    {ag.n_formasi > 0 ? (
                      <button
                        type="button"
                        onClick={() => onInspectAgency(ag.kode_instansi)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-indigo-600 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-indigo-600"
                      >
                        Lihat Formasi <ArrowRight className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Tutup Ilkom</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
