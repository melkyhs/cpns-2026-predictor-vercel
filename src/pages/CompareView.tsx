import React, { useMemo, useState } from "react";
import { GitCompareArrows, Plus, Trash2, Trophy } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPct, formatRatio, formatSalary, probColorClass } from "../api";
import type { FormasiPrediction } from "../types";

interface CompareViewProps {
  allRows: FormasiPrediction[];
  shortlistIds: string[];
  onAddShortlist: (id: string) => void;
  onRemoveShortlist: (id: string) => void;
  onFillTop3: () => void;
  onSelectDetail: (item: FormasiPrediction) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  allRows,
  shortlistIds,
  onAddShortlist,
  onRemoveShortlist,
  onFillTop3,
  onSelectDetail,
}) => {
  const [pickedNewId, setPickedNewId] = useState("");

  const items = useMemo(() => {
    const map = new Map(allRows.map((r) => [r.formasi_id, r]));
    return shortlistIds.map((id) => map.get(id)).filter((x): x is FormasiPrediction => Boolean(x));
  }, [allRows, shortlistIds]);

  const availableToAdd = useMemo(
    () => allRows.filter((r) => !shortlistIds.includes(r.formasi_id)).slice(0, 120),
    [allRows, shortlistIds]
  );

  const chartData = useMemo(
    () =>
      items.map((r) => ({
        name: `${r.kode_instansi} · ${r.provinsi.slice(0, 14)}`,
        prob: r.prob_lolos_skb_pct,
        ratio: r.pred_keketatan_2026,
      })),
    [items]
  );

  const maxProb = Math.max(0, ...items.map((i) => i.prob_lolos_skb_pct));
  const minRatio = items.length > 0 ? Math.min(...items.map((i) => i.pred_keketatan_2026)) : 0;
  const maxSalary = Math.max(0, ...items.map((i) => i.gaji_mid_juta));
  const maxOpp = Math.max(0, ...items.map((i) => i.opportunity_score));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Shortlist Head-to-Head ({items.length}/4 Formasi)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bandingkan maksimal 4 kandidat final sebelum menentukan 1 pilihan di portal SSCASN.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {items.length < 4 && (
            <div className="flex items-center gap-1.5 min-w-0">
              <select
                value={pickedNewId}
                onChange={(e) => setPickedNewId(e.target.value)}
                className="w-full sm:w-72 min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">Tambah formasi ke perbandingan...</option>
                {availableToAdd.map((r) => (
                  <option key={r.formasi_id} value={r.formasi_id}>
                    {r.kode_instansi} | {r.provinsi} | {r.jabatan_title} ({r.kuota} kursi)
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!pickedNewId}
                onClick={() => {
                  if (pickedNewId) {
                    onAddShortlist(pickedNewId);
                    setPickedNewId("");
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onFillTop3}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Isi Top 3 Otomatis
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-700 dark:bg-slate-900">
          <GitCompareArrows className="h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada formasi di daftar perbandingan
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Klik ikon simpan di tab Rekomendasi atau klik tombol &quot;Isi Top 3 Otomatis&quot;.
          </p>
        </div>
      ) : (
        <>
          {/* Comparison Matrix Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/50">
                  <th className="w-44 px-4 py-3 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Parameter
                  </th>
                  {items.map((item) => (
                    <th key={item.formasi_id} className="min-w-[210px] px-4 py-3 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectDetail(item)}
                          className="text-left hover:text-indigo-600 dark:hover:text-indigo-400"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {item.jabatan_title}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                            {item.kode_instansi} · {item.provinsi}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveShortlist(item.formasi_id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Unit Kerja</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {i.unit_kerja_short}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Skor Peluang (0–100)</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 font-mono font-bold tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-slate-900 dark:text-white">
                        {i.opportunity_score.toFixed(1)}
                        {i.opportunity_score === maxOpp && (
                          <Trophy className="h-3.5 w-3.5 text-amber-500" />
                        )}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Peluang Lolos SKB</td>
                  {items.map((i) => {
                    const cls = probColorClass(i.prob_lolos_skb_pct);
                    return (
                      <td key={i.formasi_id} className="px-4 py-3 font-mono font-bold tabular-nums">
                        <span className={cls.text}>{formatPct(i.prob_lolos_skb_pct)}</span>
                        {i.prob_lolos_skb_pct === maxProb && (
                          <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            Tertinggi
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Estimasi Peluang NIP</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {formatPct(i.prob_nip_est_pct)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Saingan (P10–P90)</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 font-mono tabular-nums">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatRatio(i.pred_keketatan_2026)}
                      </span>{" "}
                      <span className="text-slate-400">
                        ({i.pred_keketatan_2026_p10.toFixed(1)}–{i.pred_keketatan_2026_p90.toFixed(1)})
                      </span>
                      {i.pred_keketatan_2026 === minRatio && (
                        <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                          Tersepi
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Skor SKD Aman</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      ~{i.pred_skd_cutoff_2026}{" "}
                      <span className="font-normal text-slate-400">
                        ({i.pred_cutoff_2026_p10}–{i.pred_cutoff_2026_p90})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Kursi &amp; Jurusan Saingan</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {i.kuota} kursi · {i.n_eligible_majors} prodi
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Gaji Bulanan</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatSalary(i.gaji_mid_juta)}
                      {i.gaji_mid_juta === maxSalary && (
                        <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          Tertinggi
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">Tahap SKB &amp; Optimalisasi</td>
                  {items.map((i) => (
                    <td key={i.formasi_id} className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      <div>{i.skb_risk_label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Optimalisasi: {i.optimalisasi_potential} ({i.n_sibling_units} unit)
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          {/* 2 Visual Bar Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 text-xs font-bold text-slate-800 dark:text-white">
                Peluang Lolos SKB (%) — Makin Tinggi Makin Baik
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", border: "none", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                    />
                    <Bar dataKey="prob" name="Peluang SKB (%)" fill="#10b981" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 text-xs font-bold text-slate-800 dark:text-white">
                Kepadatan Saingan (1:X) — Makin Pendek Makin Sepi
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", border: "none", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                    />
                    <Bar dataKey="ratio" name="Saingan (1:X)" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
