import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileUp,
  Filter,
  Info,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import {
  fetchSmkCatalog,
  formatInt,
  formatPct,
  formatRatio,
  formatSalary,
  getSmkExportCsvUrl,
  postSmkLiveUpdate,
  postSmkUploadPdf,
  probColorClass,
} from "../api";
import type { SmkCatalogPayload, SmkFormation } from "../types";

interface SmkViewProps {
  catalog: SmkCatalogPayload | null;
  onSelectDetail: (item: SmkFormation) => void;
  onUpdateCatalog?: (next: SmkCatalogPayload) => void;
  onNotify?: (msg: string | null) => void;
}

const SMK_PROFILE_KEY = "cpns2026_smk_profile_v2";

interface SmkFilterState {
  usia: number;
  targetSkd: number;
  scenario: "konservatif" | "moderat" | "agresif";
  enableBehavioral: boolean;
  region: "Semua Indonesia" | "Khusus Kalimantan" | "Luar Jawa" | "Jawa & DKI" | "Nasional";
  jalur: string;
  roleCat: string;
  hideSpecialCert: boolean;
}

const DEFAULT_SMK_FILTER: SmkFilterState = {
  usia: 22,
  targetSkd: 380,
  scenario: "moderat",
  enableBehavioral: true,
  region: "Semua Indonesia",
  jalur: "Umum",
  roleCat: "ALL",
  hideSpecialCert: false,
};

type SmkSortKey = "score" | "saingan_asc" | "skb_desc" | "kuota_desc" | "salary_desc";

export const SmkView: React.FC<SmkViewProps> = ({
  catalog,
  onSelectDetail,
  onUpdateCatalog,
  onNotify,
}) => {
  const [smkFilter, setSmkFilter] = useState<SmkFilterState>(() => {
    try {
      const raw = localStorage.getItem(SMK_PROFILE_KEY);
      return raw ? { ...DEFAULT_SMK_FILTER, ...JSON.parse(raw) } : DEFAULT_SMK_FILTER;
    } catch {
      return DEFAULT_SMK_FILTER;
    }
  });

  const [searchText, setSearchText] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [provFilter, setProvFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<SmkSortKey>("score");
  const [page, setPage] = useState(1);
  const [refreshingMl, setRefreshingMl] = useState(false);
  const [showLab, setShowLab] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [applyingLive, setApplyingLive] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [liveWeight, setLiveWeight] = useState(0.65);
  const [liveInputs, setLiveInputs] = useState<Record<string, string>>({
    KEMENHUT: "",
    MA: "",
    KEMENHAM: "",
    KEMENKUM: "",
    KKP: "",
  });

  const pageSize = 20;
  const didMountRef = useRef(false);

  useEffect(() => {
    localStorage.setItem(SMK_PROFILE_KEY, JSON.stringify(smkFilter));
  }, [smkFilter]);

  useEffect(() => {
    const needsInitialCustomSync =
      !didMountRef.current &&
      (smkFilter.targetSkd !== DEFAULT_SMK_FILTER.targetSkd ||
        smkFilter.scenario !== DEFAULT_SMK_FILTER.scenario ||
        smkFilter.enableBehavioral !== DEFAULT_SMK_FILTER.enableBehavioral);

    if (!didMountRef.current) {
      didMountRef.current = true;
      if (!needsInitialCustomSync) return;
    }

    const timer = window.setTimeout(async () => {
      setRefreshingMl(true);
      try {
        const next = await fetchSmkCatalog({
          scenario: smkFilter.scenario,
          targetSkd: smkFilter.targetSkd,
          enableBehavioral: smkFilter.enableBehavioral,
        });
        setLiveActive(false);
        onUpdateCatalog?.(next);
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : "Gagal memperbarui prediksi ML SLTA.");
      } finally {
        setRefreshingMl(false);
      }
    }, 240);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smkFilter.targetSkd, smkFilter.scenario, smkFilter.enableBehavioral]);

  const items = catalog?.items ?? [];
  const metrics = catalog?.model_metrics ?? {};
  const backtestRows = catalog?.calibration_backtest ?? [];
  const featImp = (catalog?.feature_importance ?? []).slice(0, 6);
  const pdfSources = catalog?.pdf_sources ?? [];

  const profileFiltered = useMemo(() => {
    return items.filter((r) => {
      if (smkFilter.usia < r.usia_min || smkFilter.usia > r.usia_max) return false;
      if (smkFilter.jalur !== "ALL" && r.jalur_formasi !== smkFilter.jalur) return false;
      if (smkFilter.roleCat !== "ALL" && r.kategori_peran !== smkFilter.roleCat) return false;
      if (smkFilter.hideSpecialCert && r.butuh_sertifikat_khusus) return false;
      if (smkFilter.region === "Khusus Kalimantan" && r.pulau !== "Kalimantan") return false;
      if (smkFilter.region === "Jawa & DKI" && r.pulau !== "Jawa") return false;
      if (smkFilter.region === "Luar Jawa" && (r.pulau === "Jawa" || r.pulau === "Nasional")) return false;
      if (smkFilter.region === "Nasional" && r.pulau !== "Nasional") return false;
      return true;
    });
  }, [items, smkFilter]);

  const agencyOptions = useMemo(() => {
    const map = new Map<string, string>();
    profileFiltered.forEach((r) => {
      if (!map.has(r.kode_instansi)) map.set(r.kode_instansi, r.nama_instansi);
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [profileFiltered]);

  const provOptions = useMemo(
    () => Array.from(new Set(profileFiltered.map((r) => r.provinsi))).sort(),
    [profileFiltered]
  );

  const viewRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = profileFiltered.filter((r) => {
      if (agencyFilter !== "ALL" && r.kode_instansi !== agencyFilter) return false;
      if (provFilter !== "ALL" && r.provinsi !== provFilter) return false;
      if (q) {
        const hay = `${r.jabatan_title} ${r.unit_kerja_short} ${r.nama_instansi} ${r.kode_instansi} ${r.provinsi} ${r.pendidikan_raw}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const aScore = a.opportunity_score ?? a.skor_peluang_smk;
      const bScore = b.opportunity_score ?? b.skor_peluang_smk;
      const aRatio = a.pred_keketatan_2026 ?? 999;
      const bRatio = b.pred_keketatan_2026 ?? 999;
      const aSkb = a.prob_lolos_skb_pct ?? 0;
      const bSkb = b.prob_lolos_skb_pct ?? 0;

      if (sortBy === "saingan_asc") return aRatio - bRatio || bScore - aScore;
      if (sortBy === "skb_desc") return bSkb - aSkb || aRatio - bRatio;
      if (sortBy === "kuota_desc") return b.kuota - a.kuota || bScore - aScore;
      if (sortBy === "salary_desc") return b.gaji_mid_juta - a.gaji_mid_juta || bScore - aScore;
      return bScore - aScore || aRatio - bRatio;
    });
    return sorted;
  }, [profileFiltered, agencyFilter, provFilter, searchText, sortBy]);

  const totalPages = Math.max(1, Math.ceil(viewRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = viewRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const totalMatchedSeats = useMemo(
    () => viewRows.reduce((s, r) => s + r.kuota, 0),
    [viewRows]
  );
  const kalSeats = useMemo(
    () => viewRows.filter((r) => r.pulau === "Kalimantan").reduce((s, r) => s + r.kuota, 0),
    [viewRows]
  );
  const viewMedianSaingan = useMemo(() => {
    const vals = viewRows
      .map((r) => r.pred_keketatan_2026)
      .filter((v): v is number => typeof v === "number")
      .sort((a, b) => a - b);
    if (vals.length === 0) return catalog?.summary.median_saingan ?? null;
    return vals[Math.floor(vals.length / 2)];
  }, [viewRows, catalog?.summary.median_saingan]);

  const viewAvgSkb = useMemo(() => {
    const vals = viewRows
      .map((r) => r.prob_lolos_skb_pct)
      .filter((v): v is number => typeof v === "number");
    if (vals.length === 0) return catalog?.summary.avg_prob_skb ?? null;
    return vals.reduce((s, v) => s + v, 0) / vals.length;
  }, [viewRows, catalog?.summary.avg_prob_skb]);

  const handleUploadSltaPdf = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingPdf(true);
    try {
      const res = await postSmkUploadPdf(files);
      const refreshed = await fetchSmkCatalog({
        scenario: smkFilter.scenario,
        targetSkd: smkFilter.targetSkd,
        enableBehavioral: smkFilter.enableBehavioral,
      });
      setLiveActive(false);
      onUpdateCatalog?.(refreshed);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Gagal memproses PDF SKD SLTA.");
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleApplyLiveBkn = async () => {
    const payload: Record<string, number> = {};
    Object.entries(liveInputs).forEach(([k, raw]) => {
      const n = Number(raw);
      if (raw.trim() !== "" && Number.isFinite(n) && n > 0) {
        payload[k] = n;
      }
    });
    if (Object.keys(payload).length === 0) {
      onNotify?.("Isi minimal 1 rasio pelamar aktual BKN (> 0) sebelum menerapkan koreksi.");
      return;
    }
    setApplyingLive(true);
    try {
      const next = await postSmkLiveUpdate(payload, liveWeight, {
        scenario: smkFilter.scenario,
        targetSkd: smkFilter.targetSkd,
        enableBehavioral: smkFilter.enableBehavioral,
      });
      setLiveActive(true);
      onUpdateCatalog?.(next);
      onNotify?.(
        `Koreksi Bayesian Live BKN SLTA diterapkan untuk ${Object.keys(payload).join(", ")}.`
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Gagal menerapkan koreksi live BKN SLTA.");
    } finally {
      setApplyingLive(false);
    }
  };

  const handleResetLiveBkn = async () => {
    setApplyingLive(true);
    try {
      const next = await fetchSmkCatalog({
        scenario: smkFilter.scenario,
        targetSkd: smkFilter.targetSkd,
        enableBehavioral: smkFilter.enableBehavioral,
      });
      setLiveActive(false);
      onUpdateCatalog?.(next);
      onNotify?.("Koreksi Live BKN SLTA direset ke baseline model 2026.");
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Gagal mereset koreksi live.");
    } finally {
      setApplyingLive(false);
    }
  };

  const exportUrl = getSmkExportCsvUrl({
    scenario: smkFilter.scenario,
    targetSkd: smkFilter.targetSkd,
    enableBehavioral: smkFilter.enableBehavioral,
  });

  const maxImp = Math.max(0.01, ...featImp.map((f) => f.importance));

  return (
    <div className="space-y-5">
      {/* Mode Isolation Info Banner */}
      <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-950 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <div className="font-bold">
              Model ML 2-Tahap Terisolasi — Lulusan SMK TKR / Otomotif &amp; SLTA Umum CPNS 2026
            </div>
            <p className="mt-0.5 leading-relaxed opacity-90">
              Menggunakan mesin terpisah dari model S-1 Ilmu Komputer (Ensemble LightGBM + ExtraTrees + GBR + Order Statistics cutoff SKD) dengan kalibrasi demografi angkatan kerja BPS, kurva kuota terbalik-U, sistem gugur SKB fisik, dan saturasi kuota raksasa 2026.
            </p>
          </div>
        </div>
        {refreshingMl && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-slate-900/70 dark:text-emerald-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Menghitung...
          </span>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Formasi &amp; Kursi Cocok (Filter)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatInt(viewRows.length)}{" "}
            <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              ({formatInt(totalMatchedSeats)} kursi)
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Khusus TKR/Otomotif live: {catalog?.summary.tkr_specific_rows ?? 0} · Total katalog:{" "}
            {formatInt(catalog?.summary.total_seats ?? 0)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Median Saingan 2026 (Filter)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatRatio(viewMedianSaingan)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Skenario <strong className="capitalize">{smkFilter.scenario}</strong> ·{" "}
            {liveActive ? "Dengan koreksi Live BKN" : "Baseline terkalibrasi"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Rata-rata Peluang SKB (Target {smkFilter.targetSkd})
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {formatPct(viewAvgSkb)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Berdasarkan simulasi Order Statistics &amp; varians kuota 3K
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kursi Kalimantan &amp; Basis PDF Riil</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatInt(kalSeats)} <span className="text-sm font-medium text-slate-500">kursi Kal.</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {catalog?.summary.n_real_pdf_rows ?? 0} baris PDF SKD 2024 riil · Spearman CV{" "}
            <strong className="font-mono">
              {typeof metrics.cv_spearman_rank_corr === "number"
                ? metrics.cv_spearman_rank_corr.toFixed(2)
                : "—"}
            </strong>
          </div>
        </div>
      </div>

      {/* Profil & Kontrol ML Pelamar SMK */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
            <Wrench className="h-4 w-4 text-emerald-600" />
            Profil &amp; Simulasi Target Pelamar SMK TKR / SLTA
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(catalog?.summary.agency_counts ?? []).map((ag) => {
              const active = agencyFilter === ag.kode_instansi;
              return (
                <button
                  key={ag.kode_instansi}
                  type="button"
                  onClick={() => {
                    setAgencyFilter(active ? "ALL" : ag.kode_instansi);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {ag.kode_instansi} ({formatInt(ag.total_seats)})
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 1: ML Controls */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <label className="min-w-0 block text-xs">
            <span className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Target Skor SKD SLTA</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{smkFilter.targetSkd}</span>
            </span>
            <input
              type="range"
              min={280}
              max={480}
              step={5}
              value={smkFilter.targetSkd}
              onChange={(e) => {
                setSmkFilter((p) => ({
                  ...p,
                  targetSkd: Number(e.target.value) || 380,
                }));
              }}
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Skenario Konsentrasi 2026
            </span>
            <select
              value={smkFilter.scenario}
              onChange={(e) =>
                setSmkFilter((p) => ({
                  ...p,
                  scenario: e.target.value as SmkFilterState["scenario"],
                }))
              }
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="konservatif">Konservatif (1.15x)</option>
              <option value="moderat">Moderat / Baseline (1.35x)</option>
              <option value="agresif">Agresif / Lonjakan Tinggi (1.65x)</option>
            </select>
          </label>

          <label className="flex h-[34px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={smkFilter.enableBehavioral}
              onChange={(e) =>
                setSmkFilter((p) => ({ ...p, enableBehavioral: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span className="truncate">Efek Perilaku &amp; Saturasi 2026</span>
          </label>

          <button
            type="button"
            onClick={() => setShowLab((v) => !v)}
            className="inline-flex h-[34px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" />
              Validasi Model, Upload PDF &amp; Live BKN
            </span>
            {showLab ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
          </button>
        </div>

        {/* Row 2: Eligibility & Profile Filters */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5 items-end pt-1 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Usia Pelamar (Tahun)
            </span>
            <input
              type="number"
              min={18}
              max={45}
              value={smkFilter.usia}
              onChange={(e) => {
                setSmkFilter((p) => ({
                  ...p,
                  usia: Math.min(45, Math.max(18, Number(e.target.value) || 22)),
                }));
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Wilayah
            </span>
            <select
              value={smkFilter.region}
              onChange={(e) => {
                setSmkFilter((p) => ({
                  ...p,
                  region: e.target.value as SmkFilterState["region"],
                }));
                setPage(1);
              }}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="Semua Indonesia">Semua Indonesia</option>
              <option value="Khusus Kalimantan">Khusus Kalimantan</option>
              <option value="Luar Jawa">Luar Jawa (Non-Nasional)</option>
              <option value="Jawa & DKI">Jawa &amp; DKI Jakarta</option>
              <option value="Nasional">Penempatan Nasional</option>
            </select>
          </label>

          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Jalur Formasi
            </span>
            <select
              value={smkFilter.jalur}
              onChange={(e) => {
                setSmkFilter((p) => ({ ...p, jalur: e.target.value }));
                setPage(1);
              }}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="Umum">Umum Saja</option>
              <option value="ALL">Semua Jalur</option>
              <option value="Putra/Putri Papua">Putra/Putri Papua</option>
              <option value="Putra/Putri Kalimantan">Putra/Putri Kalimantan</option>
              <option value="Penyandang Disabilitas">Penyandang Disabilitas</option>
            </select>
          </label>

          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Tipe Pekerjaan
            </span>
            <select
              value={smkFilter.roleCat}
              onChange={(e) => {
                setSmkFilter((p) => ({ ...p, roleCat: e.target.value }));
                setPage(1);
              }}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Semua Tipe Peran</option>
              <option value="Lapangan / Fisik">Lapangan / Fisik (Polhut, Manggala Agni)</option>
              <option value="Administrasi Kantor">Administrasi Kantor (Pengadministrasi)</option>
              <option value="Teknis Khusus">Teknis Khusus (Satwa, Kapal, dll.)</option>
            </select>
          </label>

          <label className="flex h-[34px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={smkFilter.hideSpecialCert}
              onChange={(e) => {
                setSmkFilter((p) => ({ ...p, hideSpecialCert: e.target.checked }));
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            <span className="truncate">Bebas sertifikat khusus</span>
          </label>
        </div>
      </div>

      {/* Collapsible SLTA ML Validation, PDF Upload & Live BKN Panel */}
      {showLab && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          {/* Card 1: Validation Metrics & Calibration Backtest */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Activity className="h-4 w-4 text-emerald-600" />
              Validasi Silang GroupKFold &amp; Backtest SLTA
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <div className="text-[10px] text-slate-500">CV Spearman</div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {typeof metrics.cv_spearman_rank_corr === "number"
                    ? metrics.cv_spearman_rank_corr.toFixed(4)
                    : "—"}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <div className="text-[10px] text-slate-500">MAE Cutoff SKD</div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  ±{metrics.cv_mae_skd_cutoff ?? "—"} poin
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <div className="text-[10px] text-slate-500">Baris Data Latih</div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {metrics.n_train_rows ?? 0} ({metrics.n_real_pdf_rows ?? 0} PDF riil)
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <div className="text-[10px] text-slate-500">PDF Backtest ECE</div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {typeof metrics.real_pdf_cal_ece_pct === "number"
                    ? `${metrics.real_pdf_cal_ece_pct.toFixed(1)}%`
                    : "—"}
                </div>
              </div>
            </div>

            {backtestRows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800">
                    <tr>
                      <th className="px-2.5 py-1.5">SKD</th>
                      <th className="px-2.5 py-1.5 text-right">Pred</th>
                      <th className="px-2.5 py-1.5 text-right">Aktual</th>
                      <th className="px-2.5 py-1.5 text-right">Gap</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                    {backtestRows.map((b) => (
                      <tr key={b.target_skd}>
                        <td className="px-2.5 py-1">{b.target_skd}</td>
                        <td className="px-2.5 py-1 text-right">{b.mean_pred_prob_pct.toFixed(1)}%</td>
                        <td className="px-2.5 py-1 text-right">{b.actual_pass_rate_pct.toFixed(1)}%</td>
                        <td className="px-2.5 py-1 text-right">{b.abs_gap_pct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Card 2: Feature Importance & Upload PDF SKD SLTA */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Faktor Penentu Paling Kuat (SLTA) &amp; Upload PDF
            </div>
            <div className="space-y-1.5">
              {featImp.map((fi) => (
                <div key={fi.feature} className="space-y-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="truncate text-slate-700 dark:text-slate-300">{fi.label}</span>
                    <span className="ml-2 font-mono text-slate-500">{(fi.importance * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, (fi.importance / maxImp) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/40 space-y-2">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Tambah PDF SKD BKN 2024 SLTA (KLHK / KKP / Kemenkumham)
              </div>
              <p className="text-[11px] text-slate-500">
                Sumber PDF aktif:{" "}
                {pdfSources.length > 0
                  ? pdfSources.map((s) => `${s.kode_instansi} (${s.n_rows})`).join(", ")
                  : "kejagung & kemkes"}
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600">
                {uploadingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileUp className="h-3.5 w-3.5" />
                )}
                <span>{uploadingPdf ? "Memproses PDF..." : "Unggah PDF SKD SLTA"}</span>
                <input
                  type="file"
                  accept=".pdf"
                  multiple
                  disabled={uploadingPdf}
                  onChange={(e) => handleUploadSltaPdf(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Card 3: Koreksi Live BKN Desember SLTA */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Koreksi Live BKN Desember (SLTA)
              </span>
              <span className="font-mono text-[11px] text-slate-500">Bobot: {liveWeight.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={1.0}
              step={0.05}
              value={liveWeight}
              onChange={(e) => setLiveWeight(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(liveInputs).map((kode) => (
                <label key={kode} className="block text-[11px]">
                  <span className="mb-0.5 block font-semibold text-slate-500">{kode} (1 : X)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    placeholder="opsional"
                    value={liveInputs[kode]}
                    onChange={(e) =>
                      setLiveInputs((prev) => ({ ...prev, [kode]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={applyingLive}
                onClick={handleApplyLiveBkn}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {applyingLive && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Terapkan Koreksi Live
              </button>
              <button
                type="button"
                disabled={applyingLive}
                onClick={handleResetLiveBkn}
                title="Reset ke baseline model 2026"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Main ML Table Section */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-3 border-b border-slate-200 p-4 dark:border-slate-800">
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
                placeholder="Cari jabatan, balai, kota, atau kualifikasi SMK..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(searchText || agencyFilter !== "ALL" || provFilter !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchText("");
                    setAgencyFilter("ALL");
                    setProvFilter("ALL");
                    setPage(1);
                  }}
                  className="rounded-xl px-2.5 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400"
                >
                  Reset Filter
                </button>
              )}
              <a
                href={exportUrl}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh CSV ML SLTA
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="min-w-0 block">
              <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Filter className="h-3 w-3" />
                Instansi
              </span>
              <select
                value={agencyFilter}
                onChange={(e) => {
                  setAgencyFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Provinsi
              </span>
              <select
                value={provFilter}
                onChange={(e) => {
                  setProvFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
              <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <ArrowDownUp className="h-3 w-3" />
                Urutkan
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SmkSortKey)}
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="score">Skor Peluang Tertinggi</option>
                <option value="saingan_asc">Saingan Tersepi</option>
                <option value="skb_desc">Peluang SKB Tertinggi</option>
                <option value="kuota_desc">Kuota Terbesar</option>
                <option value="salary_desc">Gaji Tertinggi</option>
              </select>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="py-3 pl-4 pr-3">Jabatan &amp; Unit Kerja</th>
                <th className="px-3 py-3">Instansi</th>
                <th className="px-3 py-3">Provinsi</th>
                <th className="px-3 py-3 text-right">Kursi</th>
                <th className="px-3 py-3 text-right">Saingan (P10–P90)</th>
                <th className="px-3 py-3 text-right">Est. Pelamar</th>
                <th className="px-3 py-3 text-right">SKD Aman</th>
                <th className="px-3 py-3 text-right">Peluang SKB</th>
                <th className="px-3 py-3 text-right">Peluang NIP</th>
                <th className="py-3 pl-3 pr-4 text-right">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada formasi SMK/SLTA yang cocok dengan usia atau filter saat ini.
                  </td>
                </tr>
              ) : (
                pagedRows.map((row) => {
                  const skbPct = row.prob_lolos_skb_pct ?? 0;
                  const tone = probColorClass(skbPct);
                  const oppScore = row.opportunity_score ?? row.skor_peluang_smk;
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
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{row.kode_instansi}</div>
                        <div className="text-[10px] text-slate-400">
                          {row.usia_min}–{row.usia_max} th · {row.jalur_formasi === "Umum" ? "Umum" : row.jalur_formasi}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {row.provinsi}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatInt(row.kuota)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {formatSalary(row.gaji_mid_juta)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatRatio(row.pred_keketatan_2026)}
                        </div>
                        {typeof row.pred_keketatan_2026_p10 === "number" &&
                          typeof row.pred_keketatan_2026_p90 === "number" && (
                            <div className="font-mono text-[10px] text-slate-400">
                              {row.pred_keketatan_2026_p10.toFixed(1)}–{row.pred_keketatan_2026_p90.toFixed(1)}
                            </div>
                          )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatInt(row.pred_pelamar_2026)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums">
                        ~{row.pred_skd_cutoff_2026 ?? "—"}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${tone.badge}`}>
                          {formatPct(row.prob_lolos_skb_pct)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatPct(row.prob_nip_est_pct)}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {oppScore.toFixed(1)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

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
