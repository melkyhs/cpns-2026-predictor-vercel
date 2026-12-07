import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  Layers,
  MapPin,
  ShieldAlert,
  TrendingUp,
  X,
} from "lucide-react";
import { formatInt, formatPct, formatRatio, formatSalary, probColorClass } from "../api";
import type { S1MajorFormation, S1MajorKey } from "../types";

interface S1MajorDetailDrawerProps {
  majorKey: S1MajorKey;
  item: S1MajorFormation | null;
  targetSkd: number;
  onClose: () => void;
}

export const S1MajorDetailDrawer: React.FC<S1MajorDetailDrawerProps> = ({
  majorKey,
  item,
  targetSkd,
  onClose,
}) => {
  if (!item) return null;

  const isPsi = majorKey === "psikologi";
  const skbTone = probColorClass(item.prob_lolos_skb_pct);

  const ratioMax = Math.max(60, item.pred_keketatan_2026_p90 * 1.15);
  const p10Pct = Math.min(100, (item.pred_keketatan_2026_p10 / ratioMax) * 100);
  const p90Pct = Math.min(100, (item.pred_keketatan_2026_p90 / ratioMax) * 100);
  const medPct = Math.min(100, (item.pred_keketatan_2026 / ratioMax) * 100);

  const cutMin = 300;
  const cutMax = 475;
  const clampCut = (v: number) => Math.max(0, Math.min(100, ((v - cutMin) / (cutMax - cutMin)) * 100));
  const cut10Pos = clampCut(item.pred_cutoff_2026_p10);
  const cut90Pos = clampCut(item.pred_cutoff_2026_p90);
  const cutMedPos = clampCut(item.pred_skd_cutoff_2026);
  const userSkdPos = clampCut(targetSkd);

  const rawParts = String(item.alasan_prediksi || "").split(" | ");
  const quietDrivers: string[] = [];
  const tightDrivers: string[] = [];
  rawParts.forEach((p) => {
    if (p.startsWith("Faktor Sepi:")) {
      quietDrivers.push(
        ...p
          .replace("Faktor Sepi:", "")
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    } else if (p.startsWith("Faktor Ketat:")) {
      tightDrivers.push(
        ...p
          .replace("Faktor Ketat:", "")
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    }
  });

  const multiplierBreakdown = [
    { label: "Baseline CPNS 2024", val: `${item.pred_keketatan_2024_base.toFixed(1)}x` },
    { label: "Pengali Tanpa Pemda 2026", val: `${item.multiplier_tanpa_pemda_2026.toFixed(2)}x` },
    { label: "UI Discoverability SSCASN", val: `${item.ui_discoverability_2026.toFixed(2)}x` },
    { label: "Full CAT vs SKB Gugur", val: `${item.social_fullcat_factor.toFixed(2)}x` },
    { label: "Saturasi Pool / Kuota", val: `${item.supply_quota_saturation.toFixed(2)}x` },
    { label: "Faktor Kuota Kecil", val: `${item.small_quota_factor.toFixed(2)}x` },
    { label: "Corong Ikonik / Friksi", val: `${item.iconic_funnel_factor.toFixed(2)}x` },
    { label: "Trends & Viral Medsos", val: `${item.social_trends_factor.toFixed(2)}x` },
  ];

  const badgeClass =
    item.is_exact_nomenclature === 1
      ? isPsi
        ? "bg-violet-50 text-violet-700 ring-1 ring-violet-600/20 dark:bg-violet-500/15 dark:text-violet-300"
        : "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300"
      : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300";

  const isHeavySkb = item.skb_fit_label.startsWith("Berat");

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                {item.kelayakan_label}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.jalur_formasi}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.kategori_persaingan}
              </span>
            </div>
            <h2 className="mt-2.5 text-lg font-bold leading-snug text-slate-900 dark:text-white">
              {item.jabatan_title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                {item.nama_instansi} ({item.kode_instansi})
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {item.provinsi}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail formasi"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80 dark:bg-slate-800/50 dark:ring-slate-700/60">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Hierarki Unit Penempatan SSCASN
            </div>
            <div className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {item.unit_kerja_full}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">Peluang SKB</div>
              <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${skbTone.text}`}>
                {formatPct(item.prob_lolos_skb_pct)}
              </div>
              <div className="text-[10px] text-slate-400">
                Est. NIP {formatPct(item.prob_nip_est_pct)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">Saingan 2026</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {formatRatio(item.pred_keketatan_2026)}
              </div>
              <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                P10–P90: {item.pred_keketatan_2026_p10.toFixed(1)}–{item.pred_keketatan_2026_p90.toFixed(1)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">SKD Aman</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                ~{item.pred_skd_cutoff_2026}
              </div>
              <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                {item.pred_cutoff_2026_p10}–{item.pred_cutoff_2026_p90} (
                {item.margin_skd_user >= 0 ? "+" : ""}
                {item.margin_skd_user})
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">Kursi &amp; Gaji</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {formatInt(item.kuota)} kursi
              </div>
              <div className="text-[10px] text-slate-500">
                Est. {formatInt(item.pred_pelamar_2026)} pelamar · {formatSalary(item.gaji_mid_juta)}
              </div>
            </div>
          </div>

          {/* Confidence Bars */}
          <div className="space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Rentang Perkiraan Saingan (P10 – P90)
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatRatio(item.pred_keketatan_2026)}{" "}
                  <span className="font-normal text-slate-400">
                    ({item.pred_keketatan_2026_p10.toFixed(1)}–{item.pred_keketatan_2026_p90.toFixed(1)})
                  </span>
                </span>
              </div>
              <div className="relative mt-2 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`absolute top-0 h-2.5 rounded-full ${
                    isPsi ? "bg-violet-200 dark:bg-violet-500/35" : "bg-sky-200 dark:bg-sky-500/35"
                  }`}
                  style={{ left: `${p10Pct}%`, width: `${Math.max(4, p90Pct - p10Pct)}%` }}
                />
                <div
                  className={`absolute -top-0.5 h-3.5 w-1.5 -translate-x-1/2 rounded-full ${
                    isPsi ? "bg-violet-600 dark:bg-violet-400" : "bg-sky-600 dark:bg-sky-400"
                  }`}
                  style={{ left: `${medPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Skor SKD Aman vs Targetmu ({targetSkd})
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  ~{item.pred_skd_cutoff_2026}{" "}
                  <span className="font-normal text-slate-400">
                    ({item.pred_cutoff_2026_p10}–{item.pred_cutoff_2026_p90})
                  </span>
                </span>
              </div>
              <div className="relative mt-2 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="absolute top-0 h-2.5 rounded-full bg-amber-200 dark:bg-amber-500/35"
                  style={{ left: `${cut10Pos}%`, width: `${Math.max(4, cut90Pos - cut10Pos)}%` }}
                />
                <div
                  className="absolute -top-0.5 h-3.5 w-1.5 -translate-x-1/2 rounded-full bg-amber-600 dark:bg-amber-400"
                  style={{ left: `${cutMedPos}%` }}
                />
                <div
                  className="absolute -top-1 h-4 w-1.5 -translate-x-1/2 rounded-full bg-emerald-600 ring-2 ring-white dark:bg-emerald-400 dark:ring-slate-900"
                  style={{ left: `${userSkdPos}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <ShieldAlert className="h-4 w-4 text-amber-500" />
                Kecocokan SKB &amp; Optimalisasi
              </div>
              <div className={`mt-1.5 font-medium ${isHeavySkb ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-200"}`}>
                {item.skb_fit_label}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {item.skb_risk_label} · Optimalisasi: <strong>{item.optimalisasi_potential}</strong> ({item.n_sibling_units} unit)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <GraduationCap className="h-4 w-4 text-indigo-500" />
                Syarat &amp; Saingan Prodi
              </div>
              <div className="mt-1.5 space-y-0.5 text-slate-600 dark:text-slate-300">
                <div>
                  Min IPK: <strong className="font-mono">{item.min_ipk.toFixed(2)}</strong> · Usia:{" "}
                  <strong className="font-mono">{item.usia_min}–{item.usia_max} th</strong>
                </div>
                <div>
                  Jurusan: <strong className="font-mono">{item.n_eligible_majors}</strong> prodi · TOEFL:{" "}
                  <strong>{item.wajib_toefl ? "Wajib" : "Tidak"}</strong> · Akred A:{" "}
                  <strong>{item.wajib_akreditasi_a ? "Ya" : "Tidak"}</strong>
                </div>
              </div>
            </div>
          </div>

          {(quietDrivers.length > 0 || tightDrivers.length > 0) && (
            <div className="space-y-3">
              {quietDrivers.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Faktor Penarik Peluang (Lebih Sepi)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {quietDrivers.map((d, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {tightDrivers.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Faktor Persaingan (Lebih Ketat)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tightDrivers.map((d, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-800 ring-1 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <TrendingUp className="h-4 w-4 text-indigo-500" />
              Transparansi Kalibrasi Model 2026
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {multiplierBreakdown.map((m) => (
                <div
                  key={m.label}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60"
                >
                  <span className="text-slate-500 dark:text-slate-400">{m.label}</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {m.val}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <GraduationCap className="h-4 w-4 text-indigo-500" />
              Kualifikasi Pendidikan Resmi SSCASN ({item.n_eligible_majors} prodi)
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {item.pendidikan_raw}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              {item.wajib_toefl === 1 ? (
                <AlertCircle className="h-4 w-4 text-amber-500" />
              ) : (
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
              )}
              Persyaratan Wajib Unggah ({item.persyaratan_wajib.length})
            </div>
            {item.persyaratan_wajib.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">Tidak ada rincian syarat wajib tambahan di feed API.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {item.persyaratan_wajib.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {item.persyaratan_opsional.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <CalendarClock className="h-4 w-4 text-slate-400" />
                Dokumen Tambahan Opsional ({item.persyaratan_opsional.length})
              </div>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                {item.persyaratan_opsional.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <Layers className="h-3.5 w-3.5" />
            <span>ID Formasi: <code className="font-mono">{item.formasi_id}</code></span>
          </div>
        </div>
      </aside>
    </div>
  );
};
