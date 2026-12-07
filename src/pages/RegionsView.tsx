import React, { useMemo } from "react";
import { MapPin } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { formatPct, formatRatio, formatSalary, probColorClass } from "../api";
import type { BpsProvince, FormasiPrediction } from "../types";

interface RegionsViewProps {
  eligibleRows: FormasiPrediction[];
  bpsProvinces: BpsProvince[];
  targetSkd: number;
  onSelectDetail: (item: FormasiPrediction) => void;
}

export const RegionsView: React.FC<RegionsViewProps> = ({
  eligibleRows,
  bpsProvinces,
  targetSkd,
  onSelectDetail,
}) => {
  const kalRows = useMemo(
    () =>
      eligibleRows
        .filter((r) => r.pulau === "Kalimantan")
        .sort((a, b) => a.provinsi.localeCompare(b.provinsi) || b.prob_lolos_skb_pct - a.prob_lolos_skb_pct),
    [eligibleRows]
  );

  const kalProvStats = useMemo(() => {
    const groups = new Map<string, FormasiPrediction[]>();
    kalRows.forEach((r) => {
      const list = groups.get(r.provinsi) ?? [];
      list.push(r);
      groups.set(r.provinsi, list);
    });
    return Array.from(groups.entries())
      .map(([provinsi, rows]) => {
        const sortedRatios = [...rows].map((r) => r.pred_keketatan_2026).sort((a, b) => a - b);
        const medianRatio = sortedRatios[Math.floor(sortedRatios.length / 2)] ?? 0;
        const bestProb = Math.max(...rows.map((r) => r.prob_lolos_skb_pct));
        return {
          provinsi: provinsi.replace("Kalimantan ", "Kal. "),
          fullProv: provinsi,
          nFormasi: rows.length,
          totalKursi: rows.reduce((s, r) => s + r.kuota, 0),
          medianRatio: Number(medianRatio.toFixed(1)),
          bestProb: Number(bestProb.toFixed(1)),
        };
      })
      .sort((a, b) => a.medianRatio - b.medianRatio);
  }, [kalRows]);

  const bpsScatter = useMemo(
    () =>
      bpsProvinces.map((p) => ({
        provinsi: p.provinsi,
        pulau: p.pulau,
        lulusan: p.estimasi_lulusan_it_tahunan,
        tpt: p.tpt_2025_pct,
        penduduk: p.penduduk_juta,
        ump: p.ump_2026_juta,
      })),
    [bpsProvinces]
  );

  return (
    <div className="space-y-6">
      {/* Kalimantan Spotlight */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-2.5">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Spotlight 5 Provinsi Kalimantan (Sesuai Syarat &amp; Jalurmu)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Menampilkan {kalRows.length} formasi di Pulau Kalimantan termasuk UPT Kemenhut yang sudah dipetakan per wilayah (`BPKH Wilayah V`, `BPDAS Barito`, `TN Tanjung Puting`, dll.).
            </p>
          </div>
        </div>

        {kalProvStats.length > 0 && (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                Median Persaingan Kalimantan (1:X · Makin Rendah Makin Sepi)
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={kalProvStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="provinsi" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", border: "none", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                    />
                    <Bar dataKey="medianRatio" name="Median Saingan (1:X)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                Peluang Lolos SKB Terbaik di Kalimantan (Target {targetSkd})
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={kalProvStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="provinsi" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", border: "none", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                    />
                    <Bar dataKey="bestProb" name="Peluang SKB (%)" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="py-2.5 pl-3 pr-2">Provinsi</th>
                <th className="px-3 py-2.5">Instansi</th>
                <th className="px-3 py-2.5">Jabatan &amp; Unit</th>
                <th className="px-3 py-2.5 text-right">Kursi</th>
                <th className="px-3 py-2.5 text-right">Saingan</th>
                <th className="px-3 py-2.5 text-right">SKD Aman</th>
                <th className="px-3 py-2.5 text-right">Peluang SKB</th>
                <th className="py-2.5 pl-2 pr-3 text-right">Gaji</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {kalRows.map((row) => {
                const pCls = probColorClass(row.prob_lolos_skb_pct);
                return (
                  <tr
                    key={row.formasi_id}
                    onClick={() => onSelectDetail(row)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 pl-3 pr-2 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.provinsi}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {row.kode_instansi}
                    </td>
                    <td className="px-3 py-2.5 max-w-md">
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {row.jabatan_title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        {row.unit_kerja_short}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {row.kuota}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatRatio(row.pred_keketatan_2026)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      ~{row.pred_skd_cutoff_2026}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${pCls.badge}`}>
                        {formatPct(row.prob_lolos_skb_pct)}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 pr-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatSalary(row.gaji_mid_juta)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* BPS 38 Provinces Map */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Peta Suplai Lulusan IT vs Tingkat Pengangguran Terbuka (38 Provinsi BPS)
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Provinsi di kuadran kiri-bawah cenderung memiliki suplai lulusan IT lokal yang jauh lebih sedikit dibanding Pulau Jawa.
        </p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
              <XAxis
                type="number"
                dataKey="lulusan"
                name="Lulusan IT/tahun"
                scale="log"
                domain={["auto", "auto"]}
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <YAxis
                type="number"
                dataKey="tpt"
                name="TPT 2025 (%)"
                unit="%"
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <ZAxis type="number" dataKey="penduduk" range={[50, 420]} name="Penduduk (Jt)" />
              <Tooltip
                contentStyle={{ backgroundColor: "#0f172a", border: "none", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                labelFormatter={(_, payload) => {
                  const row = payload?.[0]?.payload;
                  return row ? `${row.provinsi} (${row.pulau}) · UMP ${row.ump.toFixed(2)} jt` : "";
                }}
              />
              <Scatter data={bpsScatter} fill="#0ea5e9" fillOpacity={0.75} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
