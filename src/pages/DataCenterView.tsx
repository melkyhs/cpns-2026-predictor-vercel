import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Flame,
  Loader2,
  Radio,
  RefreshCw,
  RotateCcw,
  Upload,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatInt,
  formatPct,
  formatRatio,
  postLiveBknUpdate,
  postSyncTrends,
  postUploadCsv,
  postUploadPdf,
  postViralAlerts,
} from "../api";
import type { BootstrapPayload, FormasiPrediction, UserProfile } from "../types";

interface DataCenterViewProps {
  bootstrap: BootstrapPayload | null;
  profile: UserProfile;
  isSyncingSscasn: boolean;
  onSyncSscasn: () => Promise<void>;
  onRefreshAll: (toastMsg?: string) => Promise<void>;
}

type SubTab = "sync" | "trends" | "livebkn" | "model";

export const DataCenterView: React.FC<DataCenterViewProps> = ({
  bootstrap,
  profile,
  isSyncingSscasn,
  onSyncSscasn,
  onRefreshAll,
}) => {
  const [subTab, setSubTab] = useState<SubTab>("sync");
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Viral Alerts local state
  const [viralDraft, setViralDraft] = useState<Record<string, string>>({});
  useEffect(() => {
    if (bootstrap?.viral_alerts) {
      setViralDraft(bootstrap.viral_alerts);
    }
  }, [bootstrap?.viral_alerts]);

  // Live BKN ratios local state
  const [liveRatios, setLiveRatios] = useState<Record<string, number>>({});
  const [weightLive, setWeightLive] = useState(0.65);
  const [useProgressAdjusted, setUseProgressAdjusted] = useState(true);
  const [nationalProgress, setNationalProgress] = useState(0.35);
  const [liveBknResults, setLiveBknResults] = useState<FormasiPrediction[]>([]);

  const bknSnapshot = bootstrap?.bkn_live_snapshot;

  useEffect(() => {
    if (bknSnapshot?.available && bknSnapshot.agencies) {
      setNationalProgress(bknSnapshot.estimated_national_progress || 0.35);
      setLiveRatios((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const next: Record<string, number> = {};
        for (const [kode, m] of Object.entries(bknSnapshot.agencies)) {
          next[kode] = Number(m.live_ratio_interim.toFixed(2));
        }
        return next;
      });
    }
  }, [bknSnapshot]);

  // File upload refs
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [pdfFiles, setPdfFiles] = useState<FileList | null>(null);

  const agencies = bootstrap?.official_agencies ?? [];
  const trendsList = bootstrap?.trends.agencies ?? [];
  const activeTrendBars = trendsList
    .filter((t) => t.trend_2026_recent >= 1)
    .slice(0, 10)
    .map((t) => ({
      kode: t.kode_instansi,
      puncak2024: t.trend_2024_peak,
      tren2026: t.trend_2026_recent,
    }));

  const unmappedUpts = bootstrap?.unmapped_upts ?? [];
  const metrics = bootstrap?.model.metrics ?? {};
  const backtest = bootstrap?.model.calibration_backtest ?? [];
  const fiList = [...(bootstrap?.model.feature_importance ?? [])].reverse();

  const handleSyncTrends = async () => {
    setBusyMsg("Menarik Google Trends Indonesia...");
    setErrMsg(null);
    try {
      const res = await postSyncTrends(profile);
      await onRefreshAll(res.message);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Gagal sync Google Trends");
    } finally {
      setBusyMsg(null);
    }
  };

  const handleSaveViral = async (alertsToSave: Record<string, string>) => {
    setBusyMsg("Menyimpan Viral Alert & menghitung ulang...");
    setErrMsg(null);
    try {
      const res = await postViralAlerts(alertsToSave, profile);
      await onRefreshAll(res.message);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Gagal menyimpan Viral Alert");
    } finally {
      setBusyMsg(null);
    }
  };

  const handleLiveBknRun = async (useSavedSnapshot = false) => {
    setBusyMsg("Menghitung kalibrasi Bayesian rasio BKN...");
    setErrMsg(null);
    try {
      const ratiosToSend = useSavedSnapshot && bknSnapshot?.agencies
        ? Object.fromEntries(
            Object.entries(bknSnapshot.agencies).map(([k, m]) => [k, Number(m.live_ratio_interim.toFixed(2))])
          )
        : liveRatios;
      if (useSavedSnapshot) {
        setLiveRatios(ratiosToSend);
      }
      const res = await postLiveBknUpdate(ratiosToSend, weightLive, profile, {
        useProgressAdjusted,
        nationalProgress,
        useSavedSnapshot,
      });
      setLiveBknResults(res.items);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Gagal menghitung update BKN");
    } finally {
      setBusyMsg(null);
    }
  };

  const handleCsvUpload = async () => {
    if (!csvFile) return;
    setBusyMsg("Memproses katalog CSV 2026...");
    setErrMsg(null);
    try {
      const res = await postUploadCsv(csvFile, profile);
      setCsvFile(null);
      await onRefreshAll(res.message);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Gagal upload CSV");
    } finally {
      setBusyMsg(null);
    }
  };

  const handlePdfUpload = async () => {
    if (!pdfFiles || pdfFiles.length === 0) return;
    setBusyMsg("Membaca PDF SKD BKN & melatih ulang model...");
    setErrMsg(null);
    try {
      const res = await postUploadPdf(pdfFiles);
      setPdfFiles(null);
      await onRefreshAll(res.message);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Gagal mem-parse PDF SKD");
    } finally {
      setBusyMsg(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-card dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            ["sync", "Sync Live & Radar UPT", Database],
            ["trends", "Google Trends & Viral Alert", Flame],
            ["livebkn", "Koreksi Live BKN Desember", Radio],
            ["model", "Akurasi Model & Upload PDF", Activity],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === id
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
            {id === "sync" && unmappedUpts.length > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-900">
                {unmappedUpts.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {busyMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{busyMsg}</span>
        </div>
      )}

      {errMsg && (
        <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
          {errMsg}
        </div>
      )}

      {/* SUBTAB 1: SYNC & RADAR UPT */}
      {subTab === "sync" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Sinkronisasi API Live SSCASN BKN
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Terakhir diperbarui: <strong className="text-slate-700 dark:text-slate-200">{bootstrap?.live_meta.fetched_at_wib}</strong> ·{" "}
              {bootstrap?.live_meta.total_live_agencies ?? 0}/24 instansi tayang ({bootstrap?.live_meta.s1_ilkom_rows ?? 0} formasi).
            </p>
            <button
              type="button"
              disabled={isSyncingSscasn}
              onClick={onSyncSscasn}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isSyncingSscasn ? "animate-spin" : ""}`} />
              {isSyncingSscasn ? "Menarik Data BKN..." : "Tarik Update SSCASN 2026 Sekarang"}
            </button>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Upload CSV Formasi 2026 Manual
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                  className="text-xs text-slate-600 dark:text-slate-300"
                />
                <button
                  type="button"
                  disabled={!csvFile || Boolean(busyMsg)}
                  onClick={handleCsvUpload}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40 dark:bg-indigo-600"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Terapkan CSV
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Radar UPT Belum Terpetakan (`upt_province_map.json`)
            </h3>
            {unmappedUpts.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 p-4 text-xs font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>Semua UPT, Balai, Taman Nasional, dan unit vertikal pada snapshot live saat ini sudah terpetakan ke provinsi resminya (0 belum terpetakan).</span>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Ditemukan {unmappedUpts.length} unit daerah baru yang belum masuk kamus provinsi.</span>
                </div>
                <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60">
                      <tr>
                        <th className="px-3 py-2">Instansi</th>
                        <th className="px-3 py-2">Lokasi Raw SSCASN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {unmappedUpts.map((u, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 font-mono font-semibold">{u.kode_instansi}</td>
                          <td className="px-3 py-2">{u.lokasi_raw}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: GOOGLE TRENDS & VIRAL ALERT */}
      {subTab === "trends" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Google Trends Indonesia (2026 vs 2024)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Dibatasi ketat ±8% (±4% untuk Kemenhut/BGN/Kemenag/Kemenkes; netral 1.00x sebelum instansi tayang). Terakhir: {bootstrap?.trends.fetched_at_wib}.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(busyMsg)}
                onClick={handleSyncTrends}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Tarik Trends Live
              </button>
            </div>

            {activeTrendBars.length > 0 && (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeTrendBars}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="kode" tick={{ fontSize: 10, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", border: "none", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="puncak2024" name="Puncak 2024" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="tren2026" name="Tren 2026" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2">Instansi</th>
                    <th className="px-3 py-2 text-right">2024</th>
                    <th className="px-3 py-2 text-right">2026</th>
                    <th className="px-3 py-2 text-right">Pengali</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {trendsList.map((t) => (
                    <tr key={t.kode_instansi}>
                      <td className="px-3 py-2 font-mono font-semibold">{t.kode_instansi}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{t.trend_2024_peak.toFixed(0)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{t.trend_2026_recent.toFixed(0)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{t.trends_momentum_factor.toFixed(2)}x</td>
                      <td className="px-3 py-2 text-slate-500">{t.trends_status_label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Viral Alert IG &amp; TikTok
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tandai instansi yang mendadak viral (`sepi`=0.93x, `normal`=1.00x, `ramai`=1.08x, `viral`=1.16x).
              </p>
            </div>

            <div className="max-h-96 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2">Instansi</th>
                    <th className="px-3 py-2">Status Viral</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {agencies.map((ag) => (
                    <tr key={ag.kode_instansi}>
                      <td className="px-3 py-2">
                        <div className="font-mono font-semibold">{ag.kode_instansi}</div>
                        <div className="text-[11px] text-slate-400 line-clamp-1">{ag.nama_resmi}</div>
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={viralDraft[ag.kode_instansi] ?? "normal"}
                          onChange={(e) =>
                            setViralDraft((prev) => ({
                              ...prev,
                              [ag.kode_instansi]: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          <option value="normal">Normal (1.00x)</option>
                          <option value="sepi">Sepi (0.93x)</option>
                          <option value="ramai">Ramai (1.08x)</option>
                          <option value="viral">Viral (1.16x)</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={Boolean(busyMsg)}
                onClick={() => handleSaveViral(viralDraft)}
                className="flex-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Simpan Viral Alert
              </button>
              <button
                type="button"
                disabled={Boolean(busyMsg)}
                onClick={() => {
                  setViralDraft({});
                  handleSaveViral({});
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: KOREKSI LIVE BKN */}
      {subTab === "livebkn" && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          {bknSnapshot?.available && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Snapshot Resmi BKN · {bknSnapshot.as_of_label}
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {bknSnapshot.source} · {bknSnapshot.n_agencies} instansi terdata
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyMsg)}
                  onClick={() => handleLiveBknRun(true)}
                  className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Gunakan Snapshot BKN Terbaru (Progress-Adjusted)
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-white/80 px-3 py-2 dark:bg-slate-900/60">
                  <div className="text-[11px] text-slate-500">Total Pelamar</div>
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatInt(bknSnapshot.total_pelamar)}
                  </div>
                </div>
                <div className="rounded-lg bg-white/80 px-3 py-2 dark:bg-slate-900/60">
                  <div className="text-[11px] text-slate-500">Total Submit</div>
                  <div className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatInt(bknSnapshot.total_submit)} ({bknSnapshot.overall_conversion_pct.toFixed(1)}%)
                  </div>
                </div>
                <div className="rounded-lg bg-white/80 px-3 py-2 dark:bg-slate-900/60">
                  <div className="text-[11px] text-slate-500">Rasio Agregat Interim</div>
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {bknSnapshot.overall_ratio_interim.toFixed(2)}x
                  </div>
                </div>
                <div className="rounded-lg bg-white/80 px-3 py-2 dark:bg-slate-900/60">
                  <div className="text-[11px] text-slate-500">Estimasi Progres Daftar</div>
                  <div className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {(bknSnapshot.estimated_national_progress * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Koreksi Bayesian Real-Time (Statistik Pelamar Resmi BKN 2026)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rasio terisi otomatis dari snapshot BKN ({bknSnapshot?.as_of_label ?? "terbaru"}). Ubah angka atau nonaktifkan Progress-Adjusted jika memakai data final penutupan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={useProgressAdjusted}
                  onChange={(e) => setUseProgressAdjusted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Progress-Adjusted</span>
              </label>
              {useProgressAdjusted && (
                <label className="text-xs text-slate-600 dark:text-slate-300">
                  Progres: <strong className="font-mono">{(nationalProgress * 100).toFixed(0)}%</strong>
                  <input
                    type="range"
                    min={0.15}
                    max={1.0}
                    step={0.05}
                    value={nationalProgress}
                    onChange={(e) => setNationalProgress(Number(e.target.value))}
                    className="ml-2 w-20 align-middle"
                  />
                </label>
              )}
              <label className="text-xs text-slate-600 dark:text-slate-300">
                Bobot Live: <strong className="font-mono">{weightLive.toFixed(2)}</strong>
                <input
                  type="range"
                  min={0.2}
                  max={1.0}
                  step={0.05}
                  value={weightLive}
                  onChange={(e) => setWeightLive(Number(e.target.value))}
                  className="ml-2 w-20 align-middle"
                />
              </label>
              <button
                type="button"
                disabled={Boolean(busyMsg)}
                onClick={() => handleLiveBknRun(false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600"
              >
                Hitung Koreksi BKN
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-72 overflow-y-auto p-1">
            {agencies
              .filter((a) => a.buka_s1_ilkom)
              .map((ag) => (
                <label
                  key={ag.kode_instansi}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-slate-900 dark:text-white">
                      {ag.kode_instansi}{" "}
                      <span className="font-sans text-[10px] font-medium text-slate-400">
                        ({ag.is_live ? "Live" : "Proyeksi"})
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {ag.live_pelamar != null
                        ? `${formatInt(ag.live_pelamar)} pelamar · ${ag.live_submit_conv_pct?.toFixed(0)}% submit`
                        : ag.nama_resmi}
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    step={0.5}
                    placeholder="0"
                    value={liveRatios[ag.kode_instansi] || ""}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setLiveRatios((prev) => ({ ...prev, [ag.kode_instansi]: val }));
                    }}
                    className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              ))}
          </div>

          {bknSnapshot?.available && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Ringkasan Kalibrasi Progress-Adjusted BKN ({bknSnapshot.as_of_label} · {bknSnapshot.n_agencies} Instansi)
              </div>
              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
                    <tr>
                      <th className="px-3 py-2">Instansi</th>
                      <th className="px-3 py-2 text-right">Pelamar</th>
                      <th className="px-3 py-2 text-right">Submit (Konv.)</th>
                      <th className="px-3 py-2 text-right">Rasio Interim</th>
                      <th className="px-3 py-2 text-right">Rasio 2024</th>
                      <th className="px-3 py-2 text-right">Faktor Bayes</th>
                      <th className="px-3 py-2">Sinyal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {Object.entries(bknSnapshot.agencies)
                      .sort(([, a], [, b]) => b.live_ratio_interim - a.live_ratio_interim)
                      .map(([kode, m]) => (
                        <tr key={kode}>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-white">
                            {kode}
                            <div className="font-sans text-[10px] font-normal text-slate-400 truncate max-w-[180px]">
                              {m.instansi}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{formatInt(m.pelamar)}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatInt(m.submit)} ({m.submit_conversion_pct.toFixed(1)}%)
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                            {m.live_ratio_interim.toFixed(2)}x
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-500 tabular-nums">
                            {m.rasio_2024.toFixed(1)}x
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                            {m.bayes_factor.toFixed(2)}x
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-[11px] font-medium">
                            {m.signal_status}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {liveBknResults.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-3 py-2">Instansi</th>
                    <th className="px-3 py-2">Jabatan &amp; Unit</th>
                    <th className="px-3 py-2">Provinsi</th>
                    <th className="px-3 py-2 text-right">Saingan Baru</th>
                    <th className="px-3 py-2 text-right">SKD Aman</th>
                    <th className="px-3 py-2 text-right">Peluang SKB</th>
                    <th className="px-3 py-2 text-right">Faktor Bayes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {liveBknResults.slice(0, 30).map((r) => (
                    <tr key={r.formasi_id}>
                      <td className="px-3 py-2 font-mono font-semibold">{r.kode_instansi}</td>
                      <td className="px-3 py-2 max-w-xs truncate">{r.jabatan_title} · {r.unit_kerja_short}</td>
                      <td className="px-3 py-2">{r.provinsi}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">{formatRatio(r.pred_keketatan_2026)}</td>
                      <td className="px-3 py-2 text-right font-mono">~{r.pred_skd_cutoff_2026}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-600">{formatPct(r.prob_lolos_skb_pct)}</td>
                      <td className="px-3 py-2 text-right font-mono">{r.live_bayes_factor?.toFixed(2)}x</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: AKURASI MODEL & UPLOAD PDF */}
      {subTab === "model" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Data Riil PDF SKD BKN</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {metrics.n_real_pdf_rows ?? 0}
              </div>
              <div className="text-[11px] text-slate-400">
                {bootstrap?.model.n_real_pdf_agencies ?? 0} instansi resmi
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Spearman Rank CV</div>
              <div className="mt-1 font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {(metrics.cv_spearman_rank_corr ?? 0).toFixed(3)}
              </div>
              <div className="text-[11px] text-slate-400">
                GroupKFold {metrics.n_unique_instansi ?? 0} instansi
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Error Cutoff SKD (MAE)</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                &plusmn;{(metrics.cv_mae_skd_cutoff ?? 0).toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-400">Model 2-tahap Order Stats</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Calibration Error (ECE)</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {(metrics.real_pdf_cal_ece_pct ?? 0).toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-400">
                Brier @400: {(metrics.real_pdf_brier_400 ?? 0).toFixed(3)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Faktor Terbesar Penentu Sepi/Ketat (Feature Importance)
              </h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fiList} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#64748b" }} />
                    <YAxis type="category" dataKey="label" width={190} tick={{ fontSize: 10, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", border: "none", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                    />
                    <Bar dataKey="importance" name="Pengaruh Relatif" fill="#4f46e5" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Backtest Kalibrasi Probabilitas vs Realita PDF BKN
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-3 py-2">Target SKD</th>
                      <th className="px-3 py-2 text-right">Prediksi</th>
                      <th className="px-3 py-2 text-right">Realita BKN</th>
                      <th className="px-3 py-2 text-right">Selisih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {backtest.map((b) => (
                      <tr key={b.target_skd}>
                        <td className="px-3 py-2 font-mono font-semibold">{b.target_skd}</td>
                        <td className="px-3 py-2 text-right font-mono">{b.mean_pred_prob_pct.toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right font-mono">{b.actual_pass_rate_pct.toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-600">{b.abs_gap_pct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Upload PDF Hasil SKD BKN Baru &amp; Latih Ulang Model
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept=".pdf"
                    multiple
                    onChange={(e) => setPdfFiles(e.target.files)}
                    className="text-xs text-slate-600 dark:text-slate-300"
                  />
                  <button
                    type="button"
                    disabled={!pdfFiles || pdfFiles.length === 0 || Boolean(busyMsg)}
                    onClick={handlePdfUpload}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40 dark:bg-indigo-600"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Parse &amp; Latih Ulang
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
