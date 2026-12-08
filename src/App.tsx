import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { fetchBootstrap, fetchPredictions, fetchS1MajorCatalog, fetchSmkCatalog, postSyncSscasn } from "./api";
import { DetailDrawer } from "./components/DetailDrawer";
import { S1MajorDetailDrawer } from "./components/S1MajorDetailDrawer";
import { SidebarNav } from "./components/SidebarNav";
import { SmkDetailDrawer } from "./components/SmkDetailDrawer";
import { TopProfileBar } from "./components/TopProfileBar";
import { AgenciesView } from "./pages/AgenciesView";
import { CompareView } from "./pages/CompareView";
import { DataCenterView } from "./pages/DataCenterView";
import { RecommendationsView } from "./pages/RecommendationsView";
import { RegionsView } from "./pages/RegionsView";
import { S1MajorView } from "./pages/S1MajorView";
import { SimulatorView } from "./pages/SimulatorView";
import { SmkView } from "./pages/SmkView";
import type {
  BootstrapPayload,
  FormasiPrediction,
  NavTab,
  S1MajorCatalogPayload,
  S1MajorFormation,
  S1MajorKey,
  SmkCatalogPayload,
  SmkFormation,
  UserProfile,
} from "./types";

const PROFILE_STORAGE_KEY = "cpns2026_user_profile_v1";
const SHORTLIST_STORAGE_KEY = "cpns2026_shortlist_v1";
const THEME_STORAGE_KEY = "cpns2026_theme_v1";

const DEFAULT_PROFILE: UserProfile = {
  targetSkd: 400,
  userIpk: 3.25,
  hasToefl: false,
  hasCertIt: false,
  akredA: true,
  eligibleJalur: ["Umum"],
  regionPreset: "Semua Indonesia",
  scenario: "moderat",
  useCustomMult: false,
  customMult: 1.5,
  enableBehavioral: true,
  enableLiveBkn: true,
};

const TAB_META: Record<NavTab, { title: string; subtitle: string }> = {
  recommendations: {
    title: "Rekomendasi Formasi S-1 Ilmu Komputer",
    subtitle: "Peringkat peluang SKB, estimasi keketatan 2026, dan rentang skor SKD aman sesuai profilmu.",
  },
  compare: {
    title: "Perbandingan Head-to-Head",
    subtitle: "Evaluasi 2–4 kandidat final berdampingan sebelum mengunci 1 pilihan di portal SSCASN.",
  },
  agencies: {
    title: "24 Instansi Pusat Resmi CPNS 2026",
    subtitle: "Status live SSCASN & proyeksi berdasarkan Surat BKN No. 7758/2026 (tanpa Pemda).",
  },
  regions: {
    title: "Wilayah & Spotlight Kalimantan",
    subtitle: "Pemetaan regional UPT, suplai lulusan IT lokal, dan perbandingan 5 provinsi Kalimantan.",
  },
  simulator: {
    title: "Simulator Formasi SSCASN",
    subtitle: "Uji kombinasi instansi, kuota, jurusan saingan, dan model SKB untuk formasi spesifik.",
  },
  datacenter: {
    title: "Pusat Data, Trends & Kalibrasi Model",
    subtitle: "Sinkronisasi live SSCASN, Google Trends, Viral Alert, koreksi BKN Desember, dan backtest model.",
  },
  psikologi: {
    title: "Prediksi ML Formasi S-1 Psikologi CPNS 2026",
    subtitle: "Model 2-tahap terisolasi (Ensemble Keketatan + Order-Statistics Cutoff SKD + Kecocokan SKB) khusus S-1 Psikologi.",
  },
  manajemen: {
    title: "Prediksi ML Formasi S-1 Manajemen CPNS 2026",
    subtitle: "Model 2-tahap terisolasi dengan penyaringan ketat S-1 Manajemen FEB, saturasi kuota BGN/BPS, dan analisis SKB 60%.",
  },
  smk: {
    title: "Prediksi ML Formasi SMK TKR & SLTA Umum 2026",
    subtitle: "Model 2-tahap terisolasi (Ensemble Keketatan + Order-Statistics Cutoff SKD) khusus formasi live SMK TKR & SLTA.",
  },
};

export function App(): React.ReactElement {
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const [shortlistIds, setShortlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SHORTLIST_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "dark";
    } catch {
      return false;
    }
  });

  const [activeTab, setActiveTab] = useState<NavTab>("recommendations");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [agencyFilter, setAgencyFilter] = useState("ALL");

  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [allRows, setAllRows] = useState<FormasiPrediction[]>([]);
  const [smkCatalog, setSmkCatalog] = useState<SmkCatalogPayload | null>(null);
  const [majorCatalogs, setMajorCatalogs] = useState<Partial<Record<S1MajorKey, S1MajorCatalogPayload>>>({});
  const [loading, setLoading] = useState(true);
  const [syncingSscasn, setSyncingSscasn] = useState(false);
  const [selectedItem, setSelectedItem] = useState<FormasiPrediction | null>(null);
  const [selectedSmkItem, setSelectedSmkItem] = useState<SmkFormation | null>(null);
  const [selectedMajorItem, setSelectedMajorItem] = useState<{
    majorKey: S1MajorKey;
    item: S1MajorFormation;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem(THEME_STORAGE_KEY, darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(shortlistIds));
  }, [shortlistIds]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bs, preds, smk, psiCat, manCat] = await Promise.all([
        fetchBootstrap(profile),
        fetchPredictions(profile),
        fetchSmkCatalog({ applyBknLive: profile.enableLiveBkn }),
        fetchS1MajorCatalog("psikologi", { applyBknLive: profile.enableLiveBkn }),
        fetchS1MajorCatalog("manajemen", { applyBknLive: profile.enableLiveBkn }),
      ]);
      setBootstrap(bs);
      setAllRows(preds.items);
      setSmkCatalog(smk);
      setMajorCatalogs({ psikologi: psiCat, manajemen: manCat });
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Gagal memuat data dari server API.");
    } finally {
      setLoading(false);
    }
  }, [
    profile.scenario,
    profile.targetSkd,
    profile.useCustomMult,
    profile.customMult,
    profile.enableBehavioral,
    profile.enableLiveBkn,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter profil pribadi (tanpa wilayah -> dipakai Tab 4 Kalimantan & basis filter utama)
  const eligibleRows = useMemo(() => {
    return allRows.filter((r) => {
      if (profile.eligibleJalur.length > 0 && !profile.eligibleJalur.includes(r.jalur_formasi)) {
        return false;
      }
      if (r.min_ipk > profile.userIpk + 1e-6) return false;
      if (!profile.hasToefl && r.wajib_toefl === 1) return false;
      if (!profile.hasCertIt && r.wajib_sertifikat_it === 1) return false;
      if (!profile.akredA && r.wajib_akreditasi_a === 1) return false;
      return true;
    });
  }, [allRows, profile.eligibleJalur, profile.userIpk, profile.hasToefl, profile.hasCertIt, profile.akredA]);

  // Filter profil + wilayah
  const filteredRows = useMemo(() => {
    if (profile.regionPreset === "Khusus Kalimantan") {
      return eligibleRows.filter((r) => r.pulau === "Kalimantan");
    }
    if (profile.regionPreset === "Jawa & DKI") {
      return eligibleRows.filter((r) => r.pulau === "Jawa");
    }
    if (profile.regionPreset === "Luar Jawa") {
      return eligibleRows.filter((r) => r.pulau !== "Jawa");
    }
    return eligibleRows;
  }, [eligibleRows, profile.regionPreset]);

  const toggleShortlist = (item: FormasiPrediction) => {
    setShortlistIds((prev) => {
      if (prev.includes(item.formasi_id)) {
        return prev.filter((id) => id !== item.formasi_id);
      }
      if (prev.length >= 4) {
        setToast("Maksimal 4 formasi di daftar Bandingkan. Hapus 1 terlebih dahulu.");
        return prev;
      }
      return [...prev, item.formasi_id];
    });
  };

  const handleSyncSscasn = async () => {
    setSyncingSscasn(true);
    try {
      const res = await postSyncSscasn(profile);
      await loadData();
      setToast(res.message);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Gagal menghubungi API live SSCASN.");
    } finally {
      setSyncingSscasn(false);
    }
  };

  const handleRefreshAll = async (msg?: string) => {
    await loadData();
    if (msg) setToast(msg);
  };

  const meta = TAB_META[activeTab];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        shortlistCount={shortlistIds.length}
        unmappedCount={bootstrap?.unmapped_upts.length ?? 0}
        psikologiTotalSeats={majorCatalogs.psikologi?.summary.total_seats ?? 0}
        manajemenTotalSeats={majorCatalogs.manajemen?.summary.total_seats ?? 0}
        smkTotalSeats={smkCatalog?.summary.total_seats ?? 0}
        liveMeta={bootstrap?.live_meta}
        isSyncing={syncingSscasn}
        onSyncSscasn={handleSyncSscasn}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <TopProfileBar
          profile={profile}
          onChangeProfile={setProfile}
          scenarios={bootstrap?.scenarios ?? {}}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          pageTitle={meta.title}
          pageSubtitle={meta.subtitle}
          hideS1Controls={activeTab === "smk" || activeTab === "psikologi" || activeTab === "manajemen"}
          isolatedModeLabel={
            activeTab === "psikologi"
              ? "Mode Terisolasi: S-1 Psikologi (100% Live SSCASN)"
              : activeTab === "manajemen"
                ? "Mode Terisolasi: S-1 Manajemen FEB (100% Live SSCASN)"
                : undefined
          }
          isolatedModeTone={
            activeTab === "psikologi" ? "violet" : activeTab === "manajemen" ? "sky" : "emerald"
          }
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {toast && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-medium text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>{toast}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="rounded-lg p-1 hover:bg-indigo-100 dark:hover:bg-indigo-500/20"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {loading && allRows.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
              <span className="text-xs font-medium">Memuat prediksi &amp; model ML CPNS 2026...</span>
            </div>
          ) : (
            <>
              {activeTab === "recommendations" && (
                <RecommendationsView
                  profile={profile}
                  filteredRows={filteredRows}
                  bootstrap={bootstrap}
                  shortlistIds={shortlistIds}
                  onToggleShortlist={toggleShortlist}
                  onSelectDetail={setSelectedItem}
                  initialAgencyFilter={agencyFilter}
                  onChangeAgencyFilter={setAgencyFilter}
                />
              )}

              {activeTab === "compare" && (
                <CompareView
                  allRows={allRows}
                  shortlistIds={shortlistIds}
                  onAddShortlist={(id) =>
                    setShortlistIds((prev) =>
                      prev.includes(id) || prev.length >= 4 ? prev : [...prev, id]
                    )
                  }
                  onRemoveShortlist={(id) =>
                    setShortlistIds((prev) => prev.filter((x) => x !== id))
                  }
                  onFillTop3={() => setShortlistIds(filteredRows.slice(0, 3).map((r) => r.formasi_id))}
                  onSelectDetail={setSelectedItem}
                />
              )}

              {activeTab === "agencies" && (
                <AgenciesView
                  agencies={bootstrap?.official_agencies ?? []}
                  onInspectAgency={(kode) => {
                    setAgencyFilter(kode);
                    setActiveTab("recommendations");
                  }}
                />
              )}

              {activeTab === "regions" && (
                <RegionsView
                  eligibleRows={eligibleRows}
                  bpsProvinces={bootstrap?.bps_provinces ?? []}
                  targetSkd={profile.targetSkd}
                  onSelectDetail={setSelectedItem}
                />
              )}

              {activeTab === "simulator" && (
                <SimulatorView
                  bootstrap={bootstrap}
                  profile={profile}
                  onSelectDetail={setSelectedItem}
                />
              )}

              {activeTab === "datacenter" && (
                <DataCenterView
                  bootstrap={bootstrap}
                  profile={profile}
                  isSyncingSscasn={syncingSscasn}
                  onSyncSscasn={handleSyncSscasn}
                  onRefreshAll={handleRefreshAll}
                />
              )}

              {(activeTab === "psikologi" || activeTab === "manajemen") && (
                <S1MajorView
                  majorKey={activeTab}
                  catalog={majorCatalogs[activeTab] ?? null}
                  bpsProvinces={bootstrap?.bps_provinces ?? []}
                  onSelectDetail={(item) => setSelectedMajorItem({ majorKey: activeTab, item })}
                  onUpdateCatalog={(mk, next) =>
                    setMajorCatalogs((prev) => ({ ...prev, [mk]: next }))
                  }
                  onNotify={setToast}
                />
              )}

              {activeTab === "smk" && (
                <SmkView
                  catalog={smkCatalog}
                  onSelectDetail={setSelectedSmkItem}
                  onUpdateCatalog={setSmkCatalog}
                  onNotify={setToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      <DetailDrawer
        item={selectedItem}
        targetSkd={profile.targetSkd}
        isShortlisted={selectedItem ? shortlistIds.includes(selectedItem.formasi_id) : false}
        onToggleShortlist={toggleShortlist}
        onClose={() => setSelectedItem(null)}
      />

      <SmkDetailDrawer
        item={selectedSmkItem}
        onClose={() => setSelectedSmkItem(null)}
      />

      <S1MajorDetailDrawer
        majorKey={selectedMajorItem?.majorKey ?? "psikologi"}
        item={selectedMajorItem?.item ?? null}
        targetSkd={(() => {
          const mk = selectedMajorItem?.majorKey;
          if (!mk) return 400;
          try {
            const raw = localStorage.getItem(`cpns2026_${mk}_filter_v1`);
            if (raw) return Number(JSON.parse(raw).targetSkd) || 400;
          } catch {
            // fallback
          }
          return 400;
        })()}
        onClose={() => setSelectedMajorItem(null)}
      />
    </div>
  );
}

export default App;
