import React, { useState } from "react";
import { CheckCircle2, FlaskConical, Loader2 } from "lucide-react";
import {
  formatInt,
  formatPct,
  formatRatio,
  postSimulate,
  probColorClass,
} from "../api";
import type { BootstrapPayload, FormasiPrediction, UserProfile } from "../types";

interface SimulatorViewProps {
  bootstrap: BootstrapPayload | null;
  profile: UserProfile;
  onSelectDetail: (item: FormasiPrediction) => void;
}

const JABATAN_GROUPS = [
  "Pranata Komputer Ahli Pertama",
  "Penata Kelola Sistem dan Teknologi Informasi",
  "Auditor / Pengawas TI Ahli Pertama",
  "Manggala Informatika / Sandiman Ahli Pertama",
  "Analis Data Ilmiah / Data Analyst",
  "Statistisi Ahli Pertama",
  "Pengelola Data Spasial / GIS TI",
];

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  bootstrap,
  profile,
  onSelectDetail,
}) => {
  const instOptions = bootstrap?.inst_options ?? [];
  const provOptions = bootstrap?.bps_provinces.map((p) => p.provinsi) ?? ["Kalimantan Selatan", "DKI Jakarta"];

  const [kodeInstansi, setKodeInstansi] = useState(instOptions[0]?.kode_instansi ?? "KEMENHUT");
  const [jabatanGroup, setJabatanGroup] = useState(JABATAN_GROUPS[0]);
  const [provinsi, setProvinsi] = useState(
    provOptions.includes("Kalimantan Selatan") ? "Kalimantan Selatan" : provOptions[0]
  );
  const [jalur, setJalur] = useState("Umum");
  const [kuota, setKuota] = useState(5);
  const [majors, setMajors] = useState(5);
  const [minIpk, setMinIpk] = useState(3.0);
  const [wajibToefl, setWajibToefl] = useState(false);
  const [wajibCert, setWajibCert] = useState(false);
  const [wajibAkred, setWajibAkred] = useState(false);
  const [gajiMin, setGajiMin] = useState(8.5);
  const [gajiMax, setGajiMax] = useState(11.0);
  const [skbGugur, setSkbGugur] = useState(0);
  const [siblingUnits, setSiblingUnits] = useState(1);
  const [skdReuse, setSkdReuse] = useState(true);
  const [explicitLoc, setExplicitLoc] = useState(true);
  const [adminHassle, setAdminHassle] = useState(0);
  const [ikatanDinas, setIkatanDinas] = useState(0);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<FormasiPrediction | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    try {
      const resp = await postSimulate({
        kode_instansi: kodeInstansi,
        jabatan_group: jabatanGroup,
        provinsi,
        jalur_formasi: jalur,
        kuota,
        n_eligible_majors: majors,
        min_ipk: minIpk,
        wajib_toefl: wajibToefl,
        wajib_sertifikat_it: wajibCert,
        wajib_akreditasi_a: wajibAkred,
        gaji_min_juta: gajiMin,
        gaji_max_juta: Math.max(gajiMin, gajiMax),
        skb_non_cat_gugur: skbGugur,
        n_sibling_units: siblingUnits,
        allow_skd_reuse: skdReuse,
        has_explicit_location_name: explicitLoc,
        admin_hassle_level: adminHassle,
        ikatan_dinas_tahun: ikatanDinas,
        scenario: profile.scenario,
        target_skd: profile.targetSkd,
        custom_mult: profile.useCustomMult ? profile.customMult : null,
        enable_behavioral: profile.enableBehavioral,
      });
      setResult(resp.item);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menjalankan simulasi");
    } finally {
      setLoading(false);
    }
  };

  const pCls = result ? probColorClass(result.prob_lolos_skb_pct) : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <FlaskConical className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Simulator Formasi Spesifik SSCASN
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="min-w-0 block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Instansi</span>
            <select
              value={kodeInstansi}
              onChange={(e) => setKodeInstansi(e.target.value)}
              className="mt-1 w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {instOptions.map((o) => (
                <option key={o.kode_instansi} value={o.kode_instansi}>
                  {o.kode_instansi} — {o.nama_resmi}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Kelompok Jabatan</span>
            <select
              value={jabatanGroup}
              onChange={(e) => setJabatanGroup(e.target.value)}
              className="mt-1 w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {JABATAN_GROUPS.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Provinsi Penempatan</span>
            <select
              value={provinsi}
              onChange={(e) => setProvinsi(e.target.value)}
              className="mt-1 w-full min-w-0 truncate rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {provOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Jalur</span>
            <select
              value={jalur}
              onChange={(e) => setJalur(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {["Umum", "Lulusan Terbaik (Cumlaude)", "Putra/Putri Papua", "Penyandang Disabilitas"].map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Kursi</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={kuota}
              onChange={(e) => setKuota(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Jurusan Saingan</span>
            <input
              type="number"
              min={1}
              max={400}
              value={majors}
              onChange={(e) => setMajors(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Min IPK</span>
            <input
              type="number"
              min={2.5}
              max={3.75}
              step={0.05}
              value={minIpk}
              onChange={(e) => setMinIpk(Number(e.target.value) || 3.0)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={wajibToefl} onChange={(e) => setWajibToefl(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
            Wajib TOEFL
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={wajibCert} onChange={(e) => setWajibCert(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
            Wajib Sertifikat IT
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={wajibAkred} onChange={(e) => setWajibAkred(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
            Wajib Akreditasi A
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={skdReuse} onChange={(e) => setSkdReuse(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
            Boleh SKD 2024
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={explicitLoc} onChange={(e) => setExplicitLoc(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
            Nama Kota Tertulis Jelas
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Gaji Min (Jt)</span>
            <input
              type="number"
              step={0.5}
              min={3}
              value={gajiMin}
              onChange={(e) => setGajiMin(Number(e.target.value) || 8.0)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Gaji Maks (Jt)</span>
            <input
              type="number"
              step={0.5}
              min={4}
              value={gajiMax}
              onChange={(e) => setGajiMax(Number(e.target.value) || 10.5)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Model SKB</span>
            <select
              value={skbGugur}
              onChange={(e) => setSkbGugur(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value={0}>100% CAT BKN</option>
              <option value={1}>CAT + Wawancara</option>
              <option value={2}>SKB Berlapis / Gugur</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Unit Identik</span>
            <input
              type="number"
              min={1}
              max={200}
              value={siblingUnits}
              onChange={(e) => setSiblingUnits(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Kerumitan Berkas Fisik</span>
            <select
              value={adminHassle}
              onChange={(e) => setAdminHassle(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value={0}>0 — Daftar online standar</option>
              <option value={1}>1 — Wajib Surat Dokter Pemerintah</option>
              <option value={2}>2 — Berat (TOEFL + Berkas Ketat)</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Ikatan Dinas (Tahun)</span>
            <input
              type="number"
              min={0}
              max={15}
              value={ikatanDinas}
              onChange={(e) => setIkatanDinas(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </div>

        {err && (
          <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            {err}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
          {loading ? "Menghitung Peluang..." : "Hitung Prediksi Formasi"}
        </button>
      </form>

      {/* Right Result Panel */}
      <div className="lg:col-span-5">
        {result && pCls ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${pCls.badge}`}>
                {pCls.label} · {formatPct(result.prob_lolos_skb_pct)}
              </span>
              <button
                type="button"
                onClick={() => onSelectDetail(result)}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Buka Bedah Lengkap
              </button>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {result.jabatan_title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {result.nama_instansi} · {result.provinsi} · {result.kuota} kursi ({result.jalur_formasi})
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500">Perkiraan Saingan</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatRatio(result.pred_keketatan_2026)}
                </div>
                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  P10–P90: {result.pred_keketatan_2026_p10.toFixed(1)}–{result.pred_keketatan_2026_p90.toFixed(1)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500">Skor SKD Aman</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  ~{result.pred_skd_cutoff_2026}
                </div>
                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  Rentang {result.pred_cutoff_2026_p10}–{result.pred_cutoff_2026_p90}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500">Estimasi Pelamar</div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  ~{formatInt(result.pred_pelamar_2026)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500">Est. Peluang NIP</div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatPct(result.prob_nip_est_pct)}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                Ringkasan Faktor Prediksi
              </div>
              <p className="mt-1">{result.alasan_prediksi}</p>
            </div>
          </div>
        ) : (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <FlaskConical className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Simulasi Instan Formasi Baru
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Isi parameter formasi di sebelah kiri lalu klik Hitung Prediksi untuk menilai peluang lolos berdasarkan Target SKD {profile.targetSkd}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
