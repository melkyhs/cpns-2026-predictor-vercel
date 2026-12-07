import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownUp,
  Brain,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileUp,
  Filter,
  FlaskConical,
  Info,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  fetchS1MajorCatalog,
  formatInt,
  formatPct,
  formatRatio,
  formatSalary,
  getS1MajorExportCsvUrl,
  postS1MajorLiveUpdate,
  postS1MajorSimulate,
  postS1MajorUploadPdf,
  probColorClass,
} from "../api";
import type { BpsProvince, S1MajorCatalogPayload, S1MajorFormation, S1MajorKey } from "../types";

interface S1MajorViewProps {
  majorKey: S1MajorKey;
  catalog: S1MajorCatalogPayload | null;
  bpsProvinces: BpsProvince[];
  onSelectDetail: (item: S1MajorFormation) => void;
  onUpdateCatalog: (major: S1MajorKey, next: S1MajorCatalogPayload) => void;
  onNotify?: (msg: string | null) => void;
}

interface MajorFilterState {
  targetSkd: number;
  userIpk: number;
  usia: number;
  hasToefl: boolean;
  akredA: boolean;
  scenario: "konservatif" | "moderat" | "agresif";
  enableBehavioral: boolean;
  region: "Semua Indonesia" | "Khusus Kalimantan" | "Luar Jawa" | "Jawa & DKI" | "Nasional";
  jalur: string;
  jabGroup: string;
  nomenklaturMode: "all" | "exact";
  skbFitMode: "all" | "no_heavy";
}

type SortKey = "score" | "saingan_asc" | "skb_desc" | "kuota_desc" | "salary_desc";

const DEFAULT_FILTER: MajorFilterState = {
  targetSkd: 400,
  userIpk: 3.25,
  usia: 25,
  hasToefl: false,
  akredA: true,
  scenario: "moderat",
  enableBehavioral: true,
  region: "Semua Indonesia",
  jalur: "Umum",
  jabGroup: "ALL",
  nomenklaturMode: "all",
  skbFitMode: "all",
};

const MAJOR_COPY: Record<
  S1MajorKey,
  {
    label: string;
    bannerTitle: string;
    bannerDesc: string;
    liveAgencies: string[];
    defaultSimAgency: string;
    defaultSimGroup: string;
  }
> = {
  psikologi: {
    label: "S-1 Psikologi",
    bannerTitle: "Model ML 2-Tahap Terisolasi — S-1 Psikologi CPNS 2026",
    bannerDesc:
      "Terlatih dari 92+ formasi PDF SKD BKN 2024 riil & kalibrasi khusus Psikologi: membedakan jabatan ikonik (Asesor SDM, Konselor SDM, Analis SDM), pembimbing/pengamanan pemasyarakatan, penyuluh KB bersyarat TOEFL, serta menolak otomatis peminatan terkunci (Klinis/Profesi/S-2).",
    liveAgencies: ["KEMENHUT", "KEMENIMIPAS", "KEMENDUKBANGGA", "BPKP", "MA"],
    defaultSimAgency: "KEMENDUKBANGGA",
    defaultSimGroup: "Penyuluh KB / Kependudukan Ahli Pertama",
  },
  manajemen: {
    label: "S-1 Manajemen",
    bannerTitle: "Model ML 2-Tahap Terisolasi — S-1 Manajemen FEB CPNS 2026",
    bannerDesc:
      "Terlatih dari 324+ formasi PDF SKD BKN 2024 riil & kalibrasi pool sarjana Manajemen FEB: menyaring ketat nomenklatur (menolak Manajemen Hutan/Lahan/Informatika/Komunikasi), memperhitungkan saturasi kuota BGN KPPG & BPS Statistisi 7.002 kursi, serta memberi peringatan jebakan materi SKB 60%.",
    liveAgencies: ["BGN", "BPS", "KEMENHUT", "KEMENKOP", "BPKP"],
    defaultSimAgency: "BGN",
    defaultSimGroup: "Analis / Penelaah Teknis Kebijakan",
  },
};

export const S1MajorView: React.FC<S1MajorViewProps> = ({
  majorKey,
  catalog,
  bpsProvinces,
  onSelectDetail,
  onUpdateCatalog,
  onNotify,
}) => {
  const storageKey = `cpns2026_${majorKey}_filter_v1`;
  const copy = MAJOR_COPY[majorKey];
  const isPsi = majorKey === "psikologi";

  const [filter, setFilter] = useState<MajorFilterState>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? { ...DEFAULT_FILTER, ...JSON.parse(raw) } : DEFAULT_FILTER;
    } catch {
      return DEFAULT_FILTER;
    }
  });

  // Reload stored filter when switching between Psikologi <-> Manajemen
  const prevMajorRef = useRef<S1MajorKey>(majorKey);
  useEffect(() => {
    if (prevMajorRef.current !== majorKey) {
      prevMajorRef.current = majorKey;
      try {
        const raw = localStorage.getItem(`cpns2026_${majorKey}_filter_v1`);
        setFilter(raw ? { ...DEFAULT_FILTER, ...JSON.parse(raw) } : DEFAULT_FILTER);
      } catch {
        setFilter(DEFAULT_FILTER);
      }
      setAgencyFilter("ALL");
      setProvFilter("ALL");
      setSearchText("");
      setPage(1);
      setLiveActive(false);
      setSimResult(null);
      const initInputs: Record<string, string> = {};
      MAJOR_COPY[majorKey].liveAgencies.forEach((k) => {
        initInputs[k] = "";
      });
      setLiveInputs(initInputs);
      setSimAgency(MAJOR_COPY[majorKey].defaultSimAgency);
      setSimJabGroup(MAJOR_COPY[majorKey].defaultSimGroup);
    }
  }, [majorKey]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(filter));
  }, [storageKey, filter]);

  const [searchText, setSearchText] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [provFilter, setProvFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<SortKey>("score");
  const [page, setPage] = useState(1);
  const [refreshingMl, setRefreshingMl] = useState(false);

  const [showLab, setShowLab] = useState(false);
  const [showSim, setShowSim] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [applyingLive, setApplyingLive] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [liveWeight, setLiveWeight] = useState(0.65);
  const [liveInputs, setLiveInputs] = useState<Record<string, string>>(() => {
    const obj: Record<string, string> = {};
    copy.liveAgencies.forEach((k) => {
      obj[k] = "";
    });
    return obj;
  });

  // What-If Simulator State
  const [simAgency, setSimAgency] = useState(copy.defaultSimAgency);
  const [simJabGroup, setSimJabGroup] = useState(copy.defaultSimGroup);
  const [simProv, setSimProv] = useState("Kalimantan Selatan");
  const [simJalur, setSimJalur] = useState("Umum");
  const [simKuota, setSimKuota] = useState(3);
  const [simMajors, setSimMajors] = useState(5);
  const [simToefl, setSimToefl] = useState(false);
  const [simSkbGugur, setSimSkbGugur] = useState(0);
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<S1MajorFormation | null>(null);

  const pageSize = 20;
  const didMountRef = useRef<Record<S1MajorKey, boolean>>({ psikologi: false, manajemen: false });

  useEffect(() => {
    const needsCustomSync =
      !didMountRef.current[majorKey] &&
      (filter.targetSkd !== DEFAULT_FILTER.targetSkd ||
        filter.scenario !== DEFAULT_FILTER.scenario ||
        filter.enableBehavioral !== DEFAULT_FILTER.enableBehavioral);

    if (!didMountRef.current[majorKey]) {
      didMountRef.current[majorKey] = true;
      if (!needsCustomSync) return;
    }

    const timer = window.setTimeout(async () => {
      setRefreshingMl(true);
      try {
        const next = await fetchS1MajorCatalog(majorKey, {
          scenario: filter.scenario,
          targetSkd: filter.targetSkd,
          enableBehavioral: filter.enableBehavioral,
        });
        setLiveActive(false);
        onUpdateCatalog(majorKey, next);
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : `Gagal memperbarui prediksi ${copy.label}.`);
      } finally {
        setRefreshingMl(false);
      }
    }, 240);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [majorKey, filter.targetSkd, filter.scenario, filter.enableBehavioral]);

  const items = catalog?.items ?? [];
  const metrics = catalog?.model_metrics ?? {};
  const backtestRows = catalog?.calibration_backtest ?? [];
  const featImp = (catalog?.feature_importance ?? []).slice(0, 6);
  const pdfSources = catalog?.pdf_sources ?? [];
  const jabGroups = catalog?.jabatan_groups ?? [];

  const profileFiltered = useMemo(() => {
    return items.filter((r) => {
      if (filter.usia < r.usia_min || filter.usia > r.usia_max) return false;
      if (r.min_ipk > filter.userIpk + 1e-6) return false;
      if (!filter.hasToefl && r.wajib_toefl === 1) return false;
      if (!filter.akredA && r.wajib_akreditasi_a === 1) return false;
      if (filter.jalur !== "ALL" && r.jalur_formasi !== filter.jalur) return false;
      if (filter.jabGroup !== "ALL" && r.jabatan_group !== filter.jabGroup) return false;
      if (filter.nomenklaturMode === "exact" && r.is_exact_nomenclature !== 1) return false;
      if (filter.skbFitMode === "no_heavy" && r.skb_fit_label.startsWith("Berat")) return false;
      if (filter.region === "Khusus Kalimantan" && r.pulau !== "Kalimantan") return false;
      if (filter.region === "Jawa & DKI" && r.pulau !== "Jawa") return false;
      if (filter.region === "Luar Jawa" && (r.pulau === "Jawa" || r.pulau === "Nasional")) return false;
      if (filter.region === "Nasional" && r.pulau !== "Nasional") return false;
      return true;
    });
  }, [items, filter]);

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
        const hay = `${r.jabatan_title} ${r.jabatan_group} ${r.unit_kerja_short} ${r.nama_instansi} ${r.kode_instansi} ${r.provinsi} ${r.pendidikan_raw}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "saingan_asc") {
        return a.pred_keketatan_2026 - b.pred_keketatan_2026 || b.opportunity_score - a.opportunity_score;
      }
      if (sortBy === "skb_desc") {
        return b.prob_lolos_skb_pct - a.prob_lolos_skb_pct || a.pred_keketatan_2026 - b.pred_keketatan_2026;
      }
      if (sortBy === "kuota_desc") {
        return b.kuota - a.kuota || b.opportunity_score - a.opportunity_score;
      }
      if (sortBy === "salary_desc") {
        return b.gaji_mid_juta - a.gaji_mid_juta || b.opportunity_score - a.opportunity_score;
      }
      return b.opportunity_score - a.opportunity_score || a.pred_keketatan_2026 - b.pred_keketatan_2026;
    });
    return sorted;
  }, [profileFiltered, agencyFilter, provFilter, searchText, sortBy]);

  const top3 = viewRows.slice(0, 3);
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
    const vals = viewRows.map((r) => r.pred_keketatan_2026).sort((a, b) => a - b);
    if (vals.length === 0) return catalog?.summary.median_saingan ?? null;
    return vals[Math.floor(vals.length / 2)];
  }, [viewRows, catalog?.summary.median_saingan]);

  const viewAvgSkb = useMemo(() => {
    if (viewRows.length === 0) return catalog?.summary.avg_prob_skb ?? null;
    return viewRows.reduce((s, v) => s + v.prob_lolos_skb_pct, 0) / viewRows.length;
  }, [viewRows, catalog?.summary.avg_prob_skb]);

  const handleUploadPdf = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingPdf(true);
    try {
      const res = await postS1MajorUploadPdf(majorKey, files);
      const refreshed = await fetchS1MajorCatalog(majorKey, {
        scenario: filter.scenario,
        targetSkd: filter.targetSkd,
        enableBehavioral: filter.enableBehavioral,
      });
      setLiveActive(false);
      onUpdateCatalog(majorKey, refreshed);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Gagal memproses PDF SKD.");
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
      const next = await postS1MajorLiveUpdate(majorKey, payload, liveWeight, {
        scenario: filter.scenario,
        targetSkd: filter.targetSkd,
        enableBehavioral: filter.enableBehavioral,
      });
      setLiveActive(true);
      onUpdateCatalog(majorKey, next);
      onNotify?.(
        `Koreksi Bayesian Live BKN ${copy.label} diterapkan untuk ${Object.keys(payload).join(", ")}.`
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Gagal menerapkan koreksi live BKN.");
    } finally {
      setApplyingLive(false);
    }
  };

  const handleResetLiveBkn = async () => {
    setApplyingLive(true);
    try {
      const next = await fetchS1MajorCatalog(majorKey, {
        scenario: filter.scenario,
        targetSkd: filter.targetSkd,
        enableBehavioral: filter.enableBehavioral,
      });
      setLiveActive(false);
      onUpdateCatalog(majorKey, next);
      onNotify?.(`Koreksi Live BKN ${copy.label} direset ke baseline model 2026.`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Gagal mereset koreksi live.");
    } finally {
      setApplyingLive(false);
    }
  };

  const handleRunSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimLoading(true);
    try {
      const res = await postS1MajorSimulate(majorKey, {
        kode_instansi: simAgency,
        jabatan_group: simJabGroup,
        provinsi: simProv,
        jalur_formasi: simJalur,
        kuota: simKuota,
        n_eligible_majors: simMajors,
        min_ipk: filter.userIpk,
        usia_max: 35,
        wajib_toefl: simToefl,
        wajib_akreditasi_a: false,
        skb_non_cat_gugur: simSkbGugur,
        scenario: filter.scenario,
        target_skd: filter.targetSkd,
        enable_behavioral: filter.enableBehavioral,
      });
      setSimResult(res.item);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Gagal menjalankan simulator.");
    } finally {
      setSimLoading(false);
    }
  };

  const exportUrl = getS1MajorExportCsvUrl(majorKey, {
    scenario: filter.scenario,
    targetSkd: filter.targetSkd,
    enableBehavioral: filter.enableBehavioral,
  });

  const maxImp = Math.max(0.01, ...featImp.map((f) => f.importance));
  const accentBanner = isPsi
    ? "border-violet-200 bg-violet-50/80 text-violet-950 dark:border-violet-500/25 dark:bg-violet-500/10 dark:text-violet-200"
    : "border-sky-200 bg-sky-50/80 text-sky-950 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-200";
  const accentBtnActive = isPsi ? "bg-violet-600 text-white" : "bg-sky-600 text-white";
  const accentIcon = isPsi ? "text-violet-600 dark:text-violet-400" : "text-sky-600 dark:text-sky-400";
  const accentBar = isPsi ? "bg-violet-500" : "bg-sky-500";
  const accentScore = isPsi ? "text-violet-700 dark:text-violet-400" : "text-sky-700 dark:text-sky-400";
  const MainIcon = isPsi ? Brain : Briefcase;

  return (
    <div className="space-y-5">
      {/* Isolation & Domain Intelligence Banner */}
      <div className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-xs ${accentBanner}`}>
        <div className="flex items-start gap-3">
          <Info className={`mt-0.5 h-4 w-4 shrink-0 ${accentIcon}`} />
          <div>
            <div className="font-bold">{copy.bannerTitle}</div>
            <p className="mt-0.5 leading-relaxed opacity-90">{copy.bannerDesc}</p>
          </div>
        </div>
        {refreshingMl && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-900/70 dark:text-slate-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Menghitung...
          </span>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Formasi &amp; Kursi Cocok Profil</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatInt(viewRows.length)}{" "}
            <span className={`text-sm font-semibold ${accentScore}`}>
              ({formatInt(totalMatchedSeats)} kursi)
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Nomenklatur eksak: {catalog?.summary.exact_nomenclature_rows ?? 0} · Total katalog:{" "}
            {formatInt(catalog?.summary.total_seats ?? 0)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Median Saingan 2026 (Filter)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatRatio(viewMedianSaingan)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Skenario <strong className="capitalize">{filter.scenario}</strong> ·{" "}
            {liveActive ? "Dengan koreksi Live BKN" : "Baseline terkalibrasi"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Rata-rata Peluang SKB (Target {filter.targetSkd})
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {formatPct(viewAvgSkb)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Simulasi Order Statistics &amp; varians kuota 3K
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kursi Kalimantan &amp; Basis PDF Riil</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatInt(kalSeats)} <span className="text-sm font-medium text-slate-500">kursi Kal.</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {catalog?.summary.n_real_pdf_rows ?? 0} PDF 2024 riil · Spearman CV{" "}
            <strong className="font-mono">
              {typeof metrics.cv_spearman_rank_corr === "number"
                ? metrics.cv_spearman_rank_corr.toFixed(2)
                : "—"}
            </strong>
          </div>
        </div>
      </div>

      {/* Top 3 Spotlight */}
      {top3.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className={`h-4 w-4 ${accentIcon}`} />
              <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Top 3 Pilihan Teratas {copy.label} Sesuai Profil
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Klik kartu untuk bedah faktor &amp; risiko SKB 60%
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {top3.map((row, idx) => {
              const tone = probColorClass(row.prob_lolos_skb_pct);
              return (
                <button
                  key={row.formasi_id}
                  type="button"
                  onClick={() => onSelectDetail(row)}
                  className="text-left rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      #{idx + 1} · {row.kode_instansi}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${tone.badge}`}>
                      SKB {formatPct(row.prob_lolos_skb_pct)}
                    </span>
                  </div>
                  <div className="mt-2 font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                    {row.jabatan_title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {row.unit_kerja_short} · {row.provinsi}
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/60">
                    <div>
                      <div className="text-slate-400">Saingan</div>
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {formatRatio(row.pred_keketatan_2026)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">SKD Aman</div>
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        ~{row.pred_skd_cutoff_2026}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Skor</div>
                      <div className={`font-mono font-bold ${accentScore}`}>
                        {row.opportunity_score.toFixed(1)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    {row.skb_fit_label}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Profil & Kontrol ML */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
            <MainIcon className={`h-4 w-4 ${accentIcon}`} />
            Profil &amp; Kontrol ML Pelamar {copy.label}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(catalog?.summary.agency_counts ?? []).slice(0, 12).map((ag) => {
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
                      ? accentBtnActive
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {ag.kode_instansi} ({formatInt(ag.total_seats)})
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 1: ML Controls & Actions */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <label className="min-w-0 block text-xs">
            <span className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Target Skor SKD</span>
              <span className={`font-mono ${accentScore}`}>{filter.targetSkd}</span>
            </span>
            <input
              type="range"
              min={300}
              max={480}
              step={5}
              value={filter.targetSkd}
              onChange={(e) =>
                setFilter((p) => ({ ...p, targetSkd: Number(e.target.value) || 400 }))
              }
              className="w-full accent-indigo-600"
            />
          </label>

          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Skenario Konsentrasi 2026
            </span>
            <select
              value={filter.scenario}
              onChange={(e) =>
                setFilter((p) => ({
                  ...p,
                  scenario: e.target.value as MajorFilterState["scenario"],
                }))
              }
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {Object.entries(catalog?.scenarios ?? {}).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex h-[34px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={filter.enableBehavioral}
              onChange={(e) => setFilter((p) => ({ ...p, enableBehavioral: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span className="truncate">Efek Perilaku &amp; Trends</span>
          </label>

          <button
            type="button"
            onClick={() => setShowSim((v) => !v)}
            className="inline-flex h-[34px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <FlaskConical className={`h-3.5 w-3.5 ${accentIcon}`} />
              Simulator What-If
            </span>
            {showSim ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
          </button>

          <button
            type="button"
            onClick={() => setShowLab((v) => !v)}
            className="inline-flex h-[34px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <SlidersHorizontal className={`h-3.5 w-3.5 ${accentIcon}`} />
              Validasi, PDF &amp; Live BKN
            </span>
            {showLab ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
          </button>
        </div>

        {/* Row 2: Eligibility Filters */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6 items-end pt-1 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              IPK Kamu
            </span>
            <input
              type="number"
              min={2.5}
              max={4.0}
              step={0.05}
              value={filter.userIpk}
              onChange={(e) => {
                setFilter((p) => ({
                  ...p,
                  userIpk: Math.min(4.0, Math.max(2.5, Number(e.target.value) || 3.25)),
                }));
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <label className="block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Usia (Th)
            </span>
            <input
              type="number"
              min={18}
              max={45}
              value={filter.usia}
              onChange={(e) => {
                setFilter((p) => ({
                  ...p,
                  usia: Math.min(45, Math.max(18, Number(e.target.value) || 25)),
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
              value={filter.region}
              onChange={(e) => {
                setFilter((p) => ({
                  ...p,
                  region: e.target.value as MajorFilterState["region"],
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
              value={filter.jalur}
              onChange={(e) => {
                setFilter((p) => ({ ...p, jalur: e.target.value }));
                setPage(1);
              }}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="Umum">Umum Saja</option>
              <option value="ALL">Semua Jalur</option>
              <option value="Lulusan Terbaik (Cumlaude)">Cumlaude</option>
              <option value="Putra/Putri Papua">Putra/Putri Papua</option>
              <option value="Penyandang Disabilitas">Disabilitas</option>
            </select>
          </label>

          <label className="flex h-[34px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={filter.hasToefl}
              onChange={(e) => {
                setFilter((p) => ({ ...p, hasToefl: e.target.checked }));
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span className="truncate">Punya TOEFL / IELTS</span>
          </label>

          <label className="flex h-[34px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={filter.akredA}
              onChange={(e) => {
                setFilter((p) => ({ ...p, akredA: e.target.checked }));
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span className="truncate">Akreditasi Unggul (A)</span>
          </label>
        </div>

        {/* Row 3: Rumpun Jabatan, Nomenklatur & SKB Fit Guard */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Rumpun Jabatan
            </span>
            <select
              value={filter.jabGroup}
              onChange={(e) => {
                setFilter((p) => ({ ...p, jabGroup: e.target.value }));
                setPage(1);
              }}
              className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Semua Jabatan ({jabGroups.length} grup)</option>
              {jabGroups.map((jg) => (
                <option key={jg} value={jg}>
                  {jg}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Nomenklatur Ijazah
            </span>
            <select
              value={filter.nomenklaturMode}
              onChange={(e) => {
                setFilter((p) => ({
                  ...p,
                  nomenklaturMode: e.target.value as MajorFilterState["nomenklaturMode"],
                }));
                setPage(1);
              }}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">Semua yang Linier / Setara</option>
              <option value="exact">Hanya Nomenklatur Eksak ({copy.label})</option>
            </select>
          </label>

          <label className="min-w-0 block text-xs">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Filter Kecocokan SKB (60%)
            </span>
            <select
              value={filter.skbFitMode}
              onChange={(e) => {
                setFilter((p) => ({
                  ...p,
                  skbFitMode: e.target.value as MajorFilterState["skbFitMode"],
                }));
                setPage(1);
              }}
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">Semua Materi SKB</option>
              <option value="no_heavy">Hindari Jebakan SKB Berat (Non-Rumpun)</option>
            </select>
          </label>
        </div>
      </div>

      {/* Collapsible What-If Simulator */}
      {showSim && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <FlaskConical className={`h-4 w-4 ${accentIcon}`} />
            Simulator What-If Formasi {copy.label}
          </div>
          <form onSubmit={handleRunSimulate} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
            <label className="block text-xs">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Instansi</span>
              <select
                value={simAgency}
                onChange={(e) => setSimAgency(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {(catalog?.inst_options ?? []).map((ag) => (
                  <option key={ag.kode_instansi} value={ag.kode_instansi}>
                    {ag.kode_instansi} — {ag.nama_instansi}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Rumpun Jabatan</span>
              <select
                value={simJabGroup}
                onChange={(e) => setSimJabGroup(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {jabGroups.map((jg) => (
                  <option key={jg} value={jg}>
                    {jg}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Provinsi</span>
              <select
                value={simProv}
                onChange={(e) => setSimProv(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Nasional (Seluruh Indonesia)">Nasional (Seluruh Indonesia)</option>
                {bpsProvinces.map((p) => (
                  <option key={p.provinsi} value={p.provinsi}>
                    {p.provinsi}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Jalur</span>
              <select
                value={simJalur}
                onChange={(e) => setSimJalur(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Umum">Umum</option>
                <option value="Lulusan Terbaik (Cumlaude)">Cumlaude</option>
                <option value="Putra/Putri Papua">Putra/Putri Papua</option>
                <option value="Penyandang Disabilitas">Disabilitas</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Kuota Kursi</span>
              <input
                type="number"
                min={1}
                max={1000}
                value={simKuota}
                onChange={(e) => setSimKuota(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            <label className="block text-xs">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Jumlah Jurusan Saingan</span>
              <input
                type="number"
                min={1}
                max={400}
                value={simMajors}
                onChange={(e) => setSimMajors(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            <label className="block text-xs">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">Jenis SKB</span>
              <select
                value={simSkbGugur}
                onChange={(e) => setSimSkbGugur(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={0}>100% CAT BKN</option>
                <option value={1}>CAT + Non-CAT</option>
                <option value={2}>SKB Berlapis / Sistem Gugur</option>
              </select>
            </label>

            <div className="flex items-center gap-2">
              <label className="flex h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                <input
                  type="checkbox"
                  checked={simToefl}
                  onChange={(e) => setSimToefl(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span>TOEFL</span>
              </label>
              <button
                type="submit"
                disabled={simLoading}
                className={`flex-1 h-[34px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${accentBtnActive} disabled:opacity-50`}
              >
                {simLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Hitung Simulasi
              </button>
            </div>
          </form>

          {simResult && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {simResult.kode_instansi} · {simResult.jabatan_title} ({simResult.provinsi})
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {simResult.skb_fit_label} · {simResult.alasan_prediksi}
                </div>
              </div>
              <div className="flex items-center gap-4 font-mono">
                <div>
                  <div className="text-[10px] text-slate-400">Saingan</div>
                  <div className="font-bold">{formatRatio(simResult.pred_keketatan_2026)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">SKD Aman</div>
                  <div className="font-bold">~{simResult.pred_skd_cutoff_2026}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Peluang SKB</div>
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">
                    {formatPct(simResult.prob_lolos_skb_pct)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDetail(simResult)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-sans font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                >
                  Bedah Detail
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Collapsible Validation, PDF Upload & Live BKN Panel */}
      {showLab && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          {/* Card 1: Validation Metrics & Calibration Backtest */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Activity className={`h-4 w-4 ${accentIcon}`} />
              Validasi GroupKFold &amp; Backtest PDF 2024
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
                <div className="text-[10px] text-slate-500">Real PDF Spearman</div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {typeof metrics.real_pdf_spearman === "number"
                    ? metrics.real_pdf_spearman.toFixed(4)
                    : "—"}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <div className="text-[10px] text-slate-500">Baris Data Latih</div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {metrics.n_train_rows ?? 0} ({metrics.n_real_pdf_rows ?? 0} PDF riil)
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                <div className="text-[10px] text-slate-500">Brier@400 / ECE</div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {typeof metrics.real_pdf_brier_400 === "number"
                    ? metrics.real_pdf_brier_400.toFixed(3)
                    : "—"}{" "}
                  /{" "}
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

          {/* Card 2: Feature Importance & PDF Upload */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Faktor Penentu Utama ({copy.label}) &amp; Upload PDF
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
                      className={`h-full rounded-full ${accentBar}`}
                      style={{ width: `${Math.min(100, (fi.importance / maxImp) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/40 space-y-2">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Tambah PDF SKD BKN 2024 ({pdfSources.length} sumber aktif)
              </div>
              <p className="text-[11px] text-slate-500 line-clamp-2">
                {pdfSources.length > 0
                  ? pdfSources.map((s) => `${s.kode_instansi} (${s.n_rows})`).join(", ")
                  : "Belum ada sumber PDF"}
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600">
                {uploadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                <span>{uploadingPdf ? "Memproses PDF..." : "Unggah PDF SKD 2024"}</span>
                <input
                  type="file"
                  accept=".pdf"
                  multiple
                  disabled={uploadingPdf}
                  onChange={(e) => handleUploadPdf(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Card 3: Live BKN Correction */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Koreksi Live BKN Desember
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

      {/* Main Table Section */}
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
                placeholder={`Cari jabatan, unit kerja, kota, atau prodi (${copy.label})...`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
                  className={`rounded-xl px-2.5 py-2 text-xs font-semibold ${accentScore} hover:bg-slate-100 dark:hover:bg-slate-800`}
                >
                  Reset Filter
                </button>
              )}
              <a
                href={exportUrl}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh CSV {copy.label}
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
                onChange={(e) => setSortBy(e.target.value as SortKey)}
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
                    Tidak ada formasi {copy.label} yang cocok dengan profil atau filter saat ini.
                  </td>
                </tr>
              ) : (
                pagedRows.map((row) => {
                  const tone = probColorClass(row.prob_lolos_skb_pct);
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
                          {row.n_eligible_majors} prodi · {row.jalur_formasi === "Umum" ? "Umum" : row.jalur_formasi}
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
                        <div className="font-mono text-[10px] text-slate-400">
                          {row.pred_keketatan_2026_p10.toFixed(1)}–{row.pred_keketatan_2026_p90.toFixed(1)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatInt(row.pred_pelamar_2026)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums">
                        ~{row.pred_skd_cutoff_2026}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${tone.badge}`}>
                          {formatPct(row.prob_lolos_skb_pct)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatPct(row.prob_nip_est_pct)}
                      </td>
                      <td className={`py-3 pl-3 pr-4 text-right whitespace-nowrap font-mono font-bold tabular-nums ${accentScore}`}>
                        {row.opportunity_score.toFixed(1)}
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
