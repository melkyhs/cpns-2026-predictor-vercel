import React, { useMemo, useState } from "react";
import {
  ArrowDownUp,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  Search,
  Sparkles,
} from "lucide-react";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import {
  formatInt,
  formatPct,
  formatRatio,
  formatSalary,
  getExportCsvUrl,
  probColorClass,
  sourceBadgeClass,
} from "../api";
import type { BootstrapPayload, FormasiPrediction, UserProfile } from "../types";

interface RecommendationsViewProps {
  profile: UserProfile;
  filteredRows: FormasiPrediction[];
  bootstrap: BootstrapPayload | null;
  shortlistIds: string[];
  onToggleShortlist: (item: FormasiPrediction) => void;
  onSelectDetail: (item: FormasiPrediction) => void;
  initialAgencyFilter: string;
  onChangeAgencyFilter: (kode: string) => void;
}

type SortKey = "opportunity" | "prob_skb" | "ratio_asc" | "salary_desc" | "cutoff_asc";

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  profile,
  filteredRows,
  bootstrap,
  shortlistIds,
  onToggleShortlist,
  onSelectDetail,
  initialAgencyFilter,
  onChangeAgencyFilter,
}) => {
  const [searchText, setSearchText] = useState("");
  const [provFilter, setProvFilter] = useState("ALL");
  const [compFilter, setCompFilter] = useState<"all" | "mod" | "sepi">("all");
  const [sortBy, setSortBy] = useState<SortKey>("opportunity");
  const [showScatter, setShowScatter] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const agencyOptions = useMemo(() => {
    const map = new Map<string, string>();
    filteredRows.forEach((r) => {
      if (!map.has(r.kode_instansi)) map.set(r.kode_instansi, r.nama_instansi);
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [filteredRows]);

  const provOptions = useMemo(() => {
    return Array.from(new Set(filteredRows.map((r) => r.provinsi))).sort();
  }, [filteredRows]);

  const viewRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = filteredRows.filter((r) => {
      if (initialAgencyFilter && initialAgencyFilter !== "ALL" && r.kode_instansi !== initialAgencyFilter) {
        return false;
      }
      if (provFilter !== "ALL" && r.provinsi !== provFilter) return false;
      if (compFilter === "mod" && r.pred_keketatan_2026 > 25) return false;
      if (compFilter === "sepi" && r.pred_keketatan_2026 > 12) return false;
      if (q) {
        const hay = `${r.jabatan_title} ${r.unit_kerja_short} ${r.nama_instansi} ${r.kode_instansi} ${r.provinsi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "prob_skb") {
        return b.prob_lolos_skb_pct - a.prob_lolos_skb_pct || b.opportunity_score - a.opportunity_score;
      }
      if (sortBy === "ratio_asc") {
        return a.pred_keketatan_2026 - b.pred_keketatan_2026 || b.prob_lolos_skb_pct - a.prob_lolos_skb_pct;
      }
      if (sortBy === "salary_desc") {
        return b.gaji_mid_juta - a.gaji_mid_juta || b.prob_lolos_skb_pct - a.prob_lolos_skb_pct;
      }
      if (sortBy === "cutoff_asc") {
        return a.pred_skd_cutoff_2026 - b.pred_skd_cutoff_2026 || b.opportunity_score - a.opportunity_score;
      }
      return b.opportunity_score - a.opportunity_score || b.prob_lolos_skb_pct - a.prob_lolos_skb_pct;
    });
    return sorted;
  }, [filteredRows, initialAgencyFilter, provFilter, compFilter, searchText, sortBy]);

  const totalPages = Math.max(1, Math.ceil(viewRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = viewRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const liveMeta = bootstrap?.live_meta;
  const bestRow = viewRows[0] ?? null;
  const top5Cutoff = useMemo(() => {
    if (viewRows.length === 0) return null;
    const cuts = viewRows
      .slice(0, 5)
      .map((r) => r.pred_skd_cutoff_2026)
      .sort((a, b) => a - b);
    return cuts[Math.floor(cuts.length / 2)];
  }, [viewRows]);

  const top3 = viewRows.slice(0, 3);

  const scatterData = useMemo(
    () =>
      viewRows.slice(0, 140).map((r) => ({
        x: r.pred_keketatan_2026,
        y: r.gaji_mid_juta,
        z: Math.max(1, r.kuota),
        title: r.jabatan_title,
        agency: r.kode_instansi,
        prov: r.provinsi,
        prob: r.prob_lolos_skb_pct,
      })),
    [viewRows]
  );

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Status Instansi 2026
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {liveMeta?.total_live_agencies ?? 0}/24 Live
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {24 - (liveMeta?.zero_ilkom_live_count ?? 0)} berpotensi S-1 Ilkom ({liveMeta?.zero_ilkom_live_count ?? 0} live 0 kursi)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Formasi Cocok Profilmu
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatInt(viewRows.length)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Wilayah: {profile.regionPreset} · Total {formatInt(viewRows.reduce((s, r) => s + r.kuota, 0))} kursi
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Peluang Lolos SKB Terbaik
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {bestRow ? formatPct(bestRow.prob_lolos_skb_pct) : "—"}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {bestRow ? `${bestRow.kode_instansi} · ${bestRow.provinsi}` : "Sesuaikan filter profil"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Skor SKD Aman Top 5
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {top5Cutoff !== null ? `~${top5Cutoff}` : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {top5Cutoff !== null
              ? `Targetmu ${profile.targetSkd} (${profile.targetSkd - top5Cutoff >= 0 ? "+" : ""}${
                  profile.targetSkd - top5Cutoff
                } poin)`
              : "Belum ada formasi"}
          </div>
        </div>
      </div>

      {/* Top 3 Spotlight */}
      {top3.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Top 3 Pilihan Teratas Sesuai Profil
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Klik kartu untuk bedah faktor lengkap
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {top3.map((row, idx) => {
              const pCls = probColorClass(row.prob_lolos_skb_pct);
              const pinned = shortlistIds.includes(row.formasi_id);
              return (
                <article
                  key={row.formasi_id}
                  onClick={() => onSelectDetail(row)}
                  className="group cursor-pointer flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-all hover:border-indigo-300 hover:shadow-elevated dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 font-mono text-[11px] font-bold text-white dark:bg-slate-700">
                          {idx + 1}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${sourceBadgeClass(row.source_tier)}`}>
                          {row.source_label}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleShortlist(row);
                        }}
                        title={pinned ? "Hapus dari Bandingkan" : "Tambahkan ke Bandingkan"}
                        className={`rounded-lg p-1.5 transition-colors ${
                          pinned
                            ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
                            : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        }`}
                      >
                        {pinned ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      </button>
                    </div>

                    <h3 className="mt-3 text-base font-bold leading-snug text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                      {row.jabatan_title}
                    </h3>
                    <div className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {row.nama_instansi} · {row.provinsi}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                      {row.unit_kerja_short}
                    </div>

                    {/* Prob Bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Peluang Lolos SKB</span>
                        <span className={`font-mono font-bold tabular-nums ${pCls.text}`}>
                          {formatPct(row.prob_lolos_skb_pct)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${pCls.bar}`}
                          style={{ width: `${Math.min(100, row.prob_lolos_skb_pct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800/60">
                      <div>
                        <div className="text-[10px] font-medium uppercase text-slate-400">Saingan</div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatRatio(row.pred_keketatan_2026)}
                        </div>
                      </div>
                      <div className="border-x border-slate-200/80 dark:border-slate-700">
                        <div className="text-[10px] font-medium uppercase text-slate-400">SKD Aman</div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                          ~{row.pred_skd_cutoff_2026}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-medium uppercase text-slate-400">Kursi / Gaji</div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                          {row.kuota} · {row.gaji_mid_juta.toFixed(0)}jt
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span className="truncate pr-2">{row.skb_risk_label}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400">
                      Bedah <Eye className="h-3 w-3" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter Toolbar & Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-3 border-b border-slate-200 p-4 dark:border-slate-800">
          {/* Baris 1: Pencarian + Tombol Aksi */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari jabatan, balai, instansi, atau kota..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(searchText ||
                initialAgencyFilter !== "ALL" ||
                provFilter !== "ALL" ||
                compFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchText("");
                    onChangeAgencyFilter("ALL");
                    setProvFilter("ALL");
                    setCompFilter("all");
                    setPage(1);
                  }}
                  className="rounded-xl px-2.5 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/15"
                >
                  Reset Filter
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowScatter((s) => !s)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {showScatter ? "Tutup Peta Gaji" : "Peta Saingan vs Gaji"}
              </button>

              <a
                href={getExportCsvUrl(profile)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh CSV
              </a>
            </div>
          </div>

          {/* Baris 2: 4 Kontrol Dropdown Grid Presisi */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="min-w-0 block">
              <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                <Filter className="h-3 w-3" />
                Instansi
              </span>
              <select
                value={initialAgencyFilter}
                onChange={(e) => {
                  onChangeAgencyFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter instansi"
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Semua Instansi</option>
                {agencyOptions.map(([kode, nama]) => (
                  <option key={kode} value={kode}>
                    {kode} — {nama}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0 block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Provinsi
              </span>
              <select
                value={provFilter}
                onChange={(e) => {
                  setProvFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter provinsi"
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Semua Provinsi</option>
                {provOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0 block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Kepadatan Saingan
              </span>
              <select
                value={compFilter}
                onChange={(e) => {
                  setCompFilter(e.target.value as "all" | "mod" | "sepi");
                  setPage(1);
                }}
                aria-label="Filter saingan"
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">Semua Kepadatan</option>
                <option value="mod">Moderat &amp; Sepi (&le; 1:25)</option>
                <option value="sepi">Sepi Saja (&le; 1:12)</option>
              </select>
            </label>

            <label className="min-w-0 block">
              <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                <ArrowDownUp className="h-3 w-3" />
                Urutkan
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Urutkan formasi"
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="opportunity">Skor Peluang Tertinggi</option>
                <option value="prob_skb">Peluang SKB Tertinggi</option>
                <option value="ratio_asc">Saingan Paling Sepi</option>
                <option value="cutoff_asc">Skor SKD Aman Terendah</option>
                <option value="salary_desc">Gaji Tertinggi</option>
              </select>
            </label>
          </div>
        </div>

        {showScatter && scatterData.length > 0 && (
          <div className="border-b border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Peta Keseimbangan: Kepadatan Saingan (X) vs Estimasi Gaji Bulanan (Y)
              </div>
              <span className="text-[11px] text-slate-500">
                Posisi kiri-atas = saingan paling sepi dengan gaji tinggi (top 140 hasil filter)
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name="Saingan (1:X)"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name="Gaji (Jt)"
                    unit=" jt"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <ZAxis type="number" dataKey="z" range={[45, 320]} name="Kursi" />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      border: "none",
                      borderRadius: "10px",
                      color: "#f8fafc",
                      fontSize: "12px",
                    }}
                    formatter={(val: unknown, name: unknown) => [String(val), String(name)]}
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload;
                      return row ? `${row.agency} · ${row.title} (${row.prov})` : "";
                    }}
                  />
                  <Scatter data={scatterData} fill="#4f46e5" fillOpacity={0.68} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="py-3 pl-4 pr-3">Jabatan &amp; Unit Kerja</th>
                <th className="px-3 py-3">Instansi</th>
                <th className="px-3 py-3">Provinsi</th>
                <th className="px-3 py-3 text-right">Kursi</th>
                <th className="px-3 py-3 text-right">Saingan</th>
                <th className="px-3 py-3 text-right">SKD Aman</th>
                <th className="px-3 py-3 text-right">Peluang SKB</th>
                <th className="px-3 py-3 text-right">Gaji</th>
                <th className="py-3 pl-3 pr-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Tidak ada formasi yang cocok dengan pencarian dan filter saat ini.
                  </td>
                </tr>
              ) : (
                pagedRows.map((row) => {
                  const pCls = probColorClass(row.prob_lolos_skb_pct);
                  const pinned = shortlistIds.includes(row.formasi_id);
                  return (
                    <tr
                      key={row.formasi_id}
                      onClick={() => onSelectDetail(row)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 pl-4 pr-3 max-w-xs">
                        <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                          {row.jabatan_title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {row.unit_kerja_short}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {row.kode_instansi}
                        </div>
                        <span
                          className={`mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ${sourceBadgeClass(
                            row.source_tier
                          )}`}
                        >
                          {row.source_tier === "official" ? "Live" : "Proyeksi"}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {row.provinsi}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {row.kuota}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatRatio(row.pred_keketatan_2026)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {row.pred_keketatan_2026_p10.toFixed(1)}–{row.pred_keketatan_2026_p90.toFixed(1)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                        ~{row.pred_skd_cutoff_2026}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <span className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${pCls.badge}`}>
                          {formatPct(row.prob_lolos_skb_pct)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {formatSalary(row.gaji_mid_juta)}
                      </td>
                      <td
                        className="py-3 pl-3 pr-4 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleShortlist(row)}
                          title={pinned ? "Hapus dari Bandingkan" : "Tambahkan ke Bandingkan"}
                          className={`rounded-lg p-1.5 transition-colors ${
                            pinned
                              ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
                              : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          }`}
                        >
                          {pinned ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {viewRows.length > pageSize && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Menampilkan {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, viewRows.length)} dari{" "}
              <strong className="text-slate-800 dark:text-slate-200">{viewRows.length}</strong> formasi
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
