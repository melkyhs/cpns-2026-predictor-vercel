import React from "react";
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  Layers,
  MapPin,
  ShieldAlert,
  Wrench,
  X,
} from "lucide-react";
import { formatInt, formatPct, formatRatio, formatSalary, probColorClass } from "../api";
import type { SmkFormation } from "../types";

interface SmkDetailDrawerProps {
  item: SmkFormation | null;
  onClose: () => void;
}

export const SmkDetailDrawer: React.FC<SmkDetailDrawerProps> = ({ item, onClose }) => {
  if (!item) return null;

  const badgeTone =
    item.kelayakan_smk === "Khusus SMK TKR / Otomotif"
      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300"
      : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300";

  const skbTone = probColorClass(item.prob_lolos_skb_pct ?? 50);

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
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeTone}`}>
                {item.kelayakan_smk}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.jalur_formasi}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.kategori_persaingan ?? item.kategori_saingan_smk}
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
            aria-label="Tutup detail SMK"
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

          {/* 4-Card ML Prediction Strip */}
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
                P10–P90: {item.pred_keketatan_2026_p10?.toFixed(1) ?? "—"}–
                {item.pred_keketatan_2026_p90?.toFixed(1) ?? "—"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">SKD Aman</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                ~{item.pred_skd_cutoff_2026 ?? "—"}
              </div>
              <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                {item.pred_cutoff_2026_p10 ?? "—"}–{item.pred_cutoff_2026_p90 ?? "—"} (Margin{" "}
                {(item.margin_skd_user ?? 0) >= 0 ? "+" : ""}
                {item.margin_skd_user ?? 0})
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">Est. Pelamar / Kursi</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatInt(item.pred_pelamar_2026)}
              </div>
              <div className="text-[10px] text-slate-500">
                {formatInt(item.kuota)} kursi · {formatSalary(item.gaji_mid_juta)}
              </div>
            </div>
          </div>

          {/* Calibration & Stage-2 Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <ShieldAlert className="h-4 w-4 text-amber-500" />
                Risiko SKB &amp; Batas Usia
              </div>
              <div className="mt-1.5 text-slate-600 dark:text-slate-300">
                {item.skb_risk_label ?? item.kategori_peran}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                Usia: {item.usia_min}–{item.usia_max} tahun · Skor Peluang{" "}
                {(item.opportunity_score ?? item.skor_peluang_smk).toFixed(1)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Layers className="h-4 w-4 text-indigo-500" />
                Kalibrasi 2026 &amp; Optimalisasi BKN
              </div>
              <div className="mt-1.5 text-slate-600 dark:text-slate-300">
                Optimalisasi: <strong>{item.optimalisasi_potential ?? "Standar"}</strong> (
                {item.n_sibling_units ?? 1} unit identik)
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                Faktor Kuota: {item.small_quota_factor?.toFixed(2) ?? "1.00"}x · Saturasi:{" "}
                {item.supply_saturation_factor?.toFixed(2) ?? "1.00"}x
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
              <Wrench className="h-4 w-4 text-emerald-600" />
              Analisis Faktor Prediksi ML SLTA
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-300">
              {item.alasan_prediksi ?? item.alasan_ringkas}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <GraduationCap className="h-4 w-4 text-indigo-500" />
              Kualifikasi Pendidikan Resmi SSCASN
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {item.pendidikan_raw}
            </p>
          </div>

          {/* Syarat Wajib */}
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              {item.butuh_sertifikat_khusus ? (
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

          {/* Syarat Opsional */}
          {item.persyaratan_opsional.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <CalendarClock className="h-4 w-4 text-slate-400" />
                Dokumen Tambahan / Nilai Tambah Opsional ({item.persyaratan_opsional.length})
              </div>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                {item.persyaratan_opsional.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
