import React from "react";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  GraduationCap,
  Layers,
  MapPin,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  formatInt,
  formatPct,
  formatRatio,
  formatSalary,
  probColorClass,
  sourceBadgeClass,
} from "../api";
import type { FormasiPrediction } from "../types";

interface DetailDrawerProps {
  item: FormasiPrediction | null;
  targetSkd: number;
  isShortlisted: boolean;
  onToggleShortlist: (item: FormasiPrediction) => void;
  onClose: () => void;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  item,
  targetSkd,
  isShortlisted,
  onToggleShortlist,
  onClose,
}) => {
  if (!item) return null;

  const pCls = probColorClass(item.prob_lolos_skb_pct);
  const ratioMaxScale = Math.max(60, item.pred_keketatan_2026_p90 * 1.15);
  const p10Pct = Math.min(100, (item.pred_keketatan_2026_p10 / ratioMaxScale) * 100);
  const p90Pct = Math.min(100, (item.pred_keketatan_2026_p90 / ratioMaxScale) * 100);
  const medPct = Math.min(100, (item.pred_keketatan_2026 / ratioMaxScale) * 100);

  const cutMin = 300;
  const cutMax = 470;
  const clampCut = (v: number) => Math.max(0, Math.min(100, ((v - cutMin) / (cutMax - cutMin)) * 100));
  const cut10Pos = clampCut(item.pred_cutoff_2026_p10);
  const cut90Pos = clampCut(item.pred_cutoff_2026_p90);
  const cutMedPos = clampCut(item.pred_skd_cutoff_2026);
  const userSkdPos = clampCut(targetSkd);

  // Parse explanation string into quiet vs crowded chips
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
    { label: "Pengali Makro Tanpa Pemda", val: `${item.multiplier_tanpa_pemda_2026.toFixed(2)}x` },
    { label: "UI Discoverability SSCASN", val: `${item.ui_discoverability_2026.toFixed(2)}x` },
    { label: "Efek Full CAT vs SKB Gugur", val: `${item.social_fullcat_factor.toFixed(2)}x` },
    { label: "Hambatan Berkas Fisik", val: `${item.admin_hassle_factor.toFixed(2)}x` },
    { label: "Saturasi Kuota Besar", val: `${item.supply_quota_saturation.toFixed(2)}x` },
    { label: "Kanibalisasi Jabatan", val: `${item.cannibalization_factor.toFixed(2)}x` },
    { label: "Google Trends & Viral Medsos", val: `${item.social_trends_factor.toFixed(2)}x` },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sourceBadgeClass(
                  item.source_tier
                )}`}
              >
                {item.source_label}
              </span>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pCls.badge}`}>
                {pCls.label} · {formatPct(item.prob_lolos_skb_pct)}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.jalur_formasi}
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

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleShortlist(item)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                isShortlisted
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {isShortlisted ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Disimpan
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" />
                  Bandingkan
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail"
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Unit Kerja Penuh */}
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80 dark:bg-slate-800/50 dark:ring-slate-700/60">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Hierarki Unit Penempatan SSCASN
            </div>
            <div className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {item.unit_kerja_full}
            </div>
          </div>

          {/* 4 Metric Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Kursi Dibuka</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {item.kuota}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                Est. {formatInt(item.pred_pelamar_2026)} pelamar
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Peluang SKB</div>
              <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${pCls.text}`}>
                {formatPct(item.prob_lolos_skb_pct)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                Est. NIP {formatPct(item.prob_nip_est_pct)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Gaji Bulanan</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {formatSalary(item.gaji_mid_juta)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                {item.salary_to_ump_ratio.toFixed(1)}x UMP Prov.
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Skor Peluang</div>
              <div className="mt-1 font-mono text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {item.opportunity_score.toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                Tukin Tier {item.tukin_tier_1_5}/5
              </div>
            </div>
          </div>

          {/* Confidence Bars P10-P90 */}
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
                  className="absolute top-0 h-2.5 rounded-full bg-indigo-200 dark:bg-indigo-500/35"
                  style={{ left: `${p10Pct}%`, width: `${Math.max(4, p90Pct - p10Pct)}%` }}
                />
                <div
                  className="absolute -top-0.5 h-3.5 w-1.5 -translate-x-1/2 rounded-full bg-indigo-600 dark:bg-indigo-400"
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
                  title={`Estimasi Skor Aman: ${item.pred_skd_cutoff_2026}`}
                />
                <div
                  className="absolute -top-1 h-4 w-1.5 -translate-x-1/2 rounded-full bg-emerald-600 ring-2 ring-white dark:bg-emerald-400 dark:ring-slate-900"
                  style={{ left: `${userSkdPos}%` }}
                  title={`Target SKD Kamu: ${targetSkd}`}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>300</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  Garis hijau = Target SKD {targetSkd} ({item.margin_skd_user >= 0 ? "+" : ""}
                  {item.margin_skd_user} poin)
                </span>
                <span>470</span>
              </div>
            </div>
          </div>

          {/* Tahap SKB, Optimalisasi & Syarat */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <ShieldAlert className="h-4 w-4 text-indigo-500" />
                Profil Tahap 2 (SKB)
              </div>
              <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
                <div>Jenis: <span className="font-medium text-slate-900 dark:text-white">{item.skb_risk_label}</span></div>
                <div>Kecocokan Ilkom: <span className="font-medium text-slate-900 dark:text-white">{item.skb_ilkom_fit}</span></div>
                <div>Optimalisasi: <span className="font-medium text-slate-900 dark:text-white">{item.optimalisasi_potential}</span> ({item.n_sibling_units} unit)</div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <GraduationCap className="h-4 w-4 text-indigo-500" />
                Syarat & Saingan Prodi
              </div>
              <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
                <div>Min IPK: <span className="font-mono font-semibold text-slate-900 dark:text-white">{item.min_ipk.toFixed(2)}</span> · Jurusan: <span className="font-mono font-semibold">{item.n_eligible_majors}</span> prodi</div>
                <div>TOEFL: {item.wajib_toefl ? "Wajib" : "Tidak"} · Sertifikat IT: {item.wajib_sertifikat_it ? "Wajib" : "Tidak"}</div>
                <div>Pakai SKD 2024: {item.allow_skd_reuse ? "Ya" : "Tidak"} · Ikatan: {item.ikatan_dinas_tahun > 0 ? `${item.ikatan_dinas_tahun} th` : "Tidak"}</div>
              </div>
            </div>
          </div>

          {/* Faktor Sepi & Faktor Ketat */}
          {(quietDrivers.length > 0 || tightDrivers.length > 0) && (
            <div className="space-y-3">
              {quietDrivers.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Faktor Penarik Peluang (Lebih Sepi)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {quietDrivers.map((d, i) => (
                      <span
                        key={i}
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
                    {tightDrivers.map((d, i) => (
                      <span
                        key={i}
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

          {/* Breakdown Pengali Model */}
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

          {/* Kualifikasi Pendidikan */}
          {item.pendidikan_raw && (
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                Prodi yang Diperbolehkan Mendaftar ({item.n_eligible_majors} jurusan)
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {item.pendidikan_raw}
              </p>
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
