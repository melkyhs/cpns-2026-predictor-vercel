import type {
  BootstrapPayload,
  FormasiPrediction,
  S1MajorCatalogPayload,
  S1MajorFormation,
  S1MajorKey,
  SmkCatalogPayload,
  SmkFormation,
  UserProfile,
} from "./types";

const SCENARIO_MULTS: Record<string, number> = {
  konservatif: 1.25,
  moderat: 1.5,
  agresif: 1.85,
};

const READONLY_ERROR_MSG =
  "Fitur sinkronisasi live / upload PDF / retrain hanya tersedia di aplikasi Python lokal (versi Vercel berjalan dalam mode statis read-only).";

const jsonCache = new Map<string, Promise<unknown>>();

function fetchStaticJson<T>(path: string): Promise<T> {
  let cached = jsonCache.get(path);
  if (!cached) {
    cached = fetch(path).then(async (res) => {
      if (!res.ok) {
        throw new Error(`Gagal memuat data statis ${path} (HTTP ${res.status})`);
      }
      return res.json();
    });
    jsonCache.set(path, cached);
  }
  return cached as Promise<T>;
}

function normalizeScenario(raw?: string): "konservatif" | "moderat" | "agresif" {
  if (raw === "konservatif" || raw === "agresif" || raw === "moderat") return raw;
  return "moderat";
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function probSkbFromMargin(margin: number): number {
  const raw = 100 / (1 + Math.exp(-margin / 14));
  return round1(clamp(raw, 2, 98));
}

function classifyPersaingan(ratio: number): string {
  if (ratio <= 5) return "Sangat Sepi";
  if (ratio <= 12) return "Sepi / Moderat";
  if (ratio <= 25) return "Ramai";
  return "Sangat Ketat";
}

function adjustFormasiPrediction(
  base: FormasiPrediction,
  scenario: string,
  targetSkd: number,
  customMult: number | null,
  enableBehavioral: boolean,
  enableLiveBkn = true
): FormasiPrediction {
  const baseScenarioMult = SCENARIO_MULTS[scenario] ?? 1.5;
  let ratioScale = 1;
  let cutoffShift = 0;
  let nextBayes = base.live_bayes_factor;

  if (!enableLiveBkn && base.live_bayes_factor && base.live_bayes_factor > 0 && base.live_bayes_factor !== 1) {
    ratioScale /= base.live_bayes_factor;
    cutoffShift -= Math.log(Math.max(0.25, base.live_bayes_factor)) * 8;
    nextBayes = 1.0;
  }

  if (!enableBehavioral) {
    const behFactor = base.behavioral_2026_factor || 1;
    if (behFactor > 0) ratioScale /= behFactor;
    cutoffShift -= base.behavioral_cutoff_shift || 0;
  }

  if (customMult !== null && customMult > 0) {
    const multRatio = customMult / baseScenarioMult;
    ratioScale *= multRatio;
    cutoffShift += Math.log(Math.max(0.4, multRatio)) * 8;
  }

  const predRatio = round1(Math.max(1, base.pred_keketatan_2026 * ratioScale));
  const predP10 = round1(Math.max(1, base.pred_keketatan_2026_p10 * ratioScale));
  const predP90 = round1(Math.max(predRatio, base.pred_keketatan_2026_p90 * ratioScale));
  const predPelamar = Math.max(1, Math.round(predRatio * Math.max(1, base.kuota)));
  const cutoff = Math.round(clamp(base.pred_skd_cutoff_2026 + cutoffShift, 280, 495));
  const cutoffP10 = Math.round(clamp(base.pred_cutoff_2026_p10 + cutoffShift, 270, cutoff));
  const cutoffP90 = Math.round(clamp(base.pred_cutoff_2026_p90 + cutoffShift, cutoff, 500));

  const margin = Math.round(targetSkd - cutoff);
  const oldProbSkb = Math.max(1, base.prob_lolos_skb_pct || 50);
  const newProbSkb = probSkbFromMargin(margin);
  const probNipRatio = (base.prob_nip_est_pct || oldProbSkb * 0.5) / oldProbSkb;
  const newProbNip = round1(
    clamp((newProbSkb * probNipRatio) / Math.sqrt(Math.max(0.5, ratioScale)), 1, 95)
  );
  const oppScore = round1(
    clamp(
      base.opportunity_score +
        (newProbSkb - oldProbSkb) * 0.35 -
        Math.log(Math.max(0.4, ratioScale)) * 8,
      5,
      99
    )
  );

  return {
    ...base,
    multiplier_tanpa_pemda_2026:
      customMult !== null ? round1(customMult) : base.multiplier_tanpa_pemda_2026,
    pred_keketatan_2026: predRatio,
    pred_keketatan_2026_p10: predP10,
    pred_keketatan_2026_p90: predP90,
    pred_pelamar_2026: predPelamar,
    pred_skd_cutoff_2026: cutoff,
    pred_cutoff_2026_p10: cutoffP10,
    pred_cutoff_2026_p90: cutoffP90,
    margin_skd_user: margin,
    prob_lolos_skb_pct: newProbSkb,
    prob_nip_est_pct: newProbNip,
    opportunity_score: oppScore,
    kategori_persaingan: classifyPersaingan(predRatio),
    live_bayes_factor: nextBayes,
  };
}

function adjustSmkItem(
  item: SmkFormation,
  targetSkd: number,
  applyBknLive = true
): SmkFormation {
  let ratioScale = 1;
  let cutoffShift = 0;
  let nextBayes = item.live_bayes_factor;

  if (!applyBknLive && item.live_bayes_factor && item.live_bayes_factor > 0 && item.live_bayes_factor !== 1) {
    ratioScale /= item.live_bayes_factor;
    cutoffShift -= Math.log(Math.max(0.25, item.live_bayes_factor)) * 8;
    nextBayes = 1.0;
  }

  const baseRatio = item.pred_keketatan_2026 ?? 10;
  const predRatio = round1(Math.max(1, baseRatio * ratioScale));
  const predP10 = item.pred_keketatan_2026_p10 != null ? round1(Math.max(1, item.pred_keketatan_2026_p10 * ratioScale)) : undefined;
  const predP90 = item.pred_keketatan_2026_p90 != null ? round1(Math.max(predRatio, item.pred_keketatan_2026_p90 * ratioScale)) : undefined;
  const predPelamar = Math.max(1, Math.round(predRatio * Math.max(1, item.kuota)));
  const cutoff = Math.round(clamp((item.pred_skd_cutoff_2026 ?? 365) + cutoffShift, 280, 495));

  const margin = Math.round(targetSkd - cutoff);
  const oldProbSkb = Math.max(1, item.prob_lolos_skb_pct ?? 50);
  const newProbSkb = probSkbFromMargin(margin);
  const nipRatio = (item.prob_nip_est_pct ?? oldProbSkb * 0.5) / oldProbSkb;
  const newProbNip = round1(clamp((newProbSkb * nipRatio) / Math.sqrt(Math.max(0.5, ratioScale)), 1, 95));
  const newOpp = round1(
    clamp(
      (item.opportunity_score ?? 60) +
        (newProbSkb - oldProbSkb) * 0.35 -
        Math.log(Math.max(0.4, ratioScale)) * 8,
      5,
      99
    )
  );

  return {
    ...item,
    pred_keketatan_2026: predRatio,
    pred_keketatan_2026_p10: predP10,
    pred_keketatan_2026_p90: predP90,
    pred_pelamar_2026: predPelamar,
    pred_skd_cutoff_2026: cutoff,
    margin_skd_user: margin,
    prob_lolos_skb_pct: newProbSkb,
    prob_nip_est_pct: newProbNip,
    opportunity_score: newOpp,
    kategori_persaingan: classifyPersaingan(predRatio),
    live_bayes_factor: nextBayes,
  };
}

function adjustS1MajorItem(
  item: S1MajorFormation,
  targetSkd: number,
  applyBknLive = true
): S1MajorFormation {
  let ratioScale = 1;
  let cutoffShift = 0;
  let nextBayes = item.live_bayes_factor;

  if (!applyBknLive && item.live_bayes_factor && item.live_bayes_factor > 0 && item.live_bayes_factor !== 1) {
    ratioScale /= item.live_bayes_factor;
    cutoffShift -= Math.log(Math.max(0.25, item.live_bayes_factor)) * 8;
    nextBayes = 1.0;
  }

  const predRatio = round1(Math.max(1, item.pred_keketatan_2026 * ratioScale));
  const predP10 = round1(Math.max(1, item.pred_keketatan_2026_p10 * ratioScale));
  const predP90 = round1(Math.max(predRatio, item.pred_keketatan_2026_p90 * ratioScale));
  const predPelamar = Math.max(1, Math.round(predRatio * Math.max(1, item.kuota)));
  const cutoff = Math.round(clamp(item.pred_skd_cutoff_2026 + cutoffShift, 280, 495));

  const margin = Math.round(targetSkd - cutoff);
  const oldProbSkb = Math.max(1, item.prob_lolos_skb_pct || 50);
  const newProbSkb = probSkbFromMargin(margin);
  const nipRatio = (item.prob_nip_est_pct || oldProbSkb * 0.5) / oldProbSkb;
  const newProbNip = round1(clamp((newProbSkb * nipRatio) / Math.sqrt(Math.max(0.5, ratioScale)), 1, 95));
  const newOpp = round1(
    clamp(
      item.opportunity_score +
        (newProbSkb - oldProbSkb) * 0.35 -
        Math.log(Math.max(0.4, ratioScale)) * 8,
      5,
      99
    )
  );

  return {
    ...item,
    pred_keketatan_2026: predRatio,
    pred_keketatan_2026_p10: predP10,
    pred_keketatan_2026_p90: predP90,
    pred_pelamar_2026: predPelamar,
    pred_skd_cutoff_2026: cutoff,
    margin_skd_user: margin,
    prob_lolos_skb_pct: newProbSkb,
    prob_nip_est_pct: newProbNip,
    opportunity_score: newOpp,
    kategori_persaingan: classifyPersaingan(predRatio),
    live_bayes_factor: nextBayes,
  };
}

export async function fetchBootstrap(profile: UserProfile): Promise<BootstrapPayload> {
  const scen = normalizeScenario(profile.scenario);
  const useLive = profile.enableLiveBkn ?? true;
  const file = useLive ? `bootstrap_${scen}.json` : `bootstrap_${scen}_nolive.json`;
  return fetchStaticJson<BootstrapPayload>(`/static-data/${file}`);
}

export async function fetchPredictions(
  profile: UserProfile
): Promise<{ count: number; items: FormasiPrediction[] }> {
  const scen = normalizeScenario(profile.scenario);
  const data = await fetchStaticJson<{ count: number; items: FormasiPrediction[] }>(
    `/static-data/predictions_${scen}.json`
  );
  const customMult = profile.useCustomMult ? profile.customMult : null;
  const enableLiveBkn = profile.enableLiveBkn ?? true;
  const items = data.items.map((item) =>
    adjustFormasiPrediction(
      item,
      scen,
      profile.targetSkd,
      customMult,
      profile.enableBehavioral,
      enableLiveBkn
    )
  );
  return { count: items.length, items };
}

export async function postSimulate(
  payload: Record<string, unknown>
): Promise<{ item: FormasiPrediction }> {
  const scen = normalizeScenario(String(payload.scenario ?? "moderat"));
  const targetSkd = Number(payload.target_skd ?? 400);
  const customMult = payload.custom_mult != null ? Number(payload.custom_mult) : null;
  const enableBehavioral = Boolean(payload.enable_behavioral ?? true);
  const enableLiveBkn = Boolean(payload.apply_bkn_live ?? true);

  const data = await fetchStaticJson<{ count: number; items: FormasiPrediction[] }>(
    `/static-data/predictions_${scen}.json`
  );

  const kodeInst = String(payload.kode_instansi ?? "").toUpperCase();
  const jabatanGroup = String(payload.jabatan_group ?? "");
  const provinsi = String(payload.provinsi ?? "");
  const kuota = Math.max(1, Number(payload.kuota ?? 5));
  const nMajors = Math.max(1, Number(payload.n_eligible_majors ?? 5));
  const minIpk = Number(payload.min_ipk ?? 3.0);
  const wajibToefl = payload.wajib_toefl ? 1 : 0;
  const wajibCert = payload.wajib_sertifikat_it ? 1 : 0;
  const wajibAkred = payload.wajib_akreditasi_a ? 1 : 0;
  const gajiMin = Number(payload.gaji_min_juta ?? 8.5);
  const gajiMax = Math.max(gajiMin, Number(payload.gaji_max_juta ?? 11.0));
  const gajiMid = round1((gajiMin + gajiMax) / 2);
  const skbGugur = Number(payload.skb_non_cat_gugur ?? 0);
  const nSibling = Math.max(1, Number(payload.n_sibling_units ?? 1));
  const allowReuse = payload.allow_skd_reuse ? 1 : 0;
  const explicitLoc = payload.has_explicit_location_name ? 1 : 0;
  const adminHassle = Number(payload.admin_hassle_level ?? 0);
  const ikatanDinas = Number(payload.ikatan_dinas_tahun ?? 0);
  const jalur = String(payload.jalur_formasi ?? "Umum");

  const sameInst = data.items.filter((x) => x.kode_instansi === kodeInst);
  const pool = sameInst.length > 0 ? sameInst : data.items;
  const ref =
    pool.find((x) => x.jabatan_group === jabatanGroup && x.provinsi === provinsi) ??
    pool.find((x) => x.jabatan_group === jabatanGroup) ??
    pool.find((x) => x.provinsi === provinsi) ??
    pool[0];

  const quotaScale = Math.pow(Math.max(1, ref.kuota) / kuota, 0.28);
  const majorScale = Math.pow(nMajors / Math.max(1, ref.n_eligible_majors), 0.16);
  const filterBonus =
    (wajibToefl ? 0.78 : 1) *
    (wajibCert ? 0.85 : 1) *
    (wajibAkred ? 0.9 : 1) *
    (minIpk >= 3.25 ? 0.88 : 1) *
    (jalur !== "Umum" ? 0.55 : 1) *
    (skbGugur > 0 ? 0.88 : 1);

  const simulatedRatio = round1(
    clamp(ref.pred_keketatan_2026 * quotaScale * majorScale * filterBonus, 1.2, 250)
  );
  const cutoffDelta = Math.round(
    Math.log(Math.max(0.35, simulatedRatio / Math.max(1, ref.pred_keketatan_2026))) * 9
  );
  const simCutoff = Math.round(clamp(ref.pred_skd_cutoff_2026 + cutoffDelta, 285, 495));

  const draft: FormasiPrediction = {
    ...ref,
    formasi_id: "SIM-USER-001",
    kode_instansi: kodeInst || ref.kode_instansi,
    jabatan: jabatanGroup || ref.jabatan,
    jabatan_title: jabatanGroup || ref.jabatan_title,
    jabatan_group: jabatanGroup || ref.jabatan_group,
    unit_kerja_short: explicitLoc ? `Unit Simulasi (${provinsi})` : `Unit Pusat (${kodeInst})`,
    unit_kerja_full: `Simulasi Parameter Kustom - ${kodeInst} (${provinsi})`,
    provinsi: provinsi || ref.provinsi,
    jalur_formasi: jalur,
    kuota,
    n_eligible_majors: nMajors,
    min_ipk: minIpk,
    wajib_toefl: wajibToefl,
    wajib_sertifikat_it: wajibCert,
    wajib_akreditasi_a: wajibAkred,
    gaji_min_juta: gajiMin,
    gaji_max_juta: gajiMax,
    gaji_mid_juta: gajiMid,
    skb_non_cat_gugur: skbGugur,
    n_sibling_units: nSibling,
    allow_skd_reuse: allowReuse,
    has_explicit_location_name: explicitLoc,
    admin_hassle_level: adminHassle,
    ikatan_dinas_tahun: ikatanDinas,
    source_label: "Simulasi Interaktif (Mode Statis)",
    source_tier: "projected",
    pred_keketatan_2026: simulatedRatio,
    pred_keketatan_2026_p10: round1(Math.max(1, simulatedRatio * 0.72)),
    pred_keketatan_2026_p90: round1(simulatedRatio * 1.35),
    pred_pelamar_2026: Math.max(1, Math.round(simulatedRatio * kuota)),
    pred_skd_cutoff_2026: simCutoff,
    pred_cutoff_2026_p10: Math.round(clamp(simCutoff - 15, 275, simCutoff)),
    pred_cutoff_2026_p90: Math.round(clamp(simCutoff + 15, simCutoff, 500)),
    alasan_prediksi: `Simulasi berdasar baseline ML ${ref.kode_instansi} (${ref.jabatan_group}) dengan penyesuaian kuota ${kuota} kursi, ${nMajors} prodi saingan, serta filter administratif kustom.`,
  };

  return {
    item: adjustFormasiPrediction(
      draft,
      scen,
      targetSkd,
      customMult,
      enableBehavioral,
      enableLiveBkn
    ),
  };
}

export async function postSyncSscasn(_profile: UserProfile): Promise<{ ok: boolean; message: string }> {
  throw new Error(READONLY_ERROR_MSG);
}

export async function postSyncTrends(_profile: UserProfile): Promise<{ ok: boolean; message: string }> {
  throw new Error(READONLY_ERROR_MSG);
}

export async function postViralAlerts(
  _alerts: Record<string, string>,
  _profile: UserProfile
): Promise<{ ok: boolean; saved: Record<string, string>; message: string }> {
  throw new Error(READONLY_ERROR_MSG);
}

export async function postLiveBknUpdate(
  liveRatios: Record<string, number>,
  weightLive: number,
  profile: UserProfile,
  opts?: {
    useProgressAdjusted?: boolean;
    nationalProgress?: number;
    useSavedSnapshot?: boolean;
  }
): Promise<{ ok: boolean; agencies: string[]; count: number; items: FormasiPrediction[] }> {
  const scen = normalizeScenario(profile.scenario);
  const { items: baseItems } = await fetchPredictions({ ...profile, enableLiveBkn: false });
  const w = clamp(weightLive, 0.1, 1.0);
  const progress = clamp(opts?.nationalProgress ?? 0.35, 0.15, 1.0);
  const useProgressAdjusted = opts?.useProgressAdjusted ?? false;
  const useSavedSnapshot = opts?.useSavedSnapshot ?? false;

  const bootstrap = useSavedSnapshot
    ? await fetchStaticJson<BootstrapPayload>(`/static-data/bootstrap_${scen}.json`)
    : null;
  const snapAgencies = bootstrap?.bkn_live_snapshot?.agencies ?? {};

  const activeSet = new Set<string>();
  const updated = baseItems.map((item) => {
    const baseRatio = Math.max(1, item.pred_keketatan_2026);
    const snap = useSavedSnapshot ? snapAgencies[item.kode_instansi] : undefined;
    const liveVal = liveRatios[item.kode_instansi];

    let blended = baseRatio;
    let factor = 1.0;

    if (snap && snap.bayes_factor > 0) {
      activeSet.add(item.kode_instansi);
      factor = round2(Math.pow(snap.bayes_factor, w / 0.65));
      blended = round1(Math.max(1, baseRatio * factor));
    } else if (liveVal && liveVal > 0) {
      activeSet.add(item.kode_instansi);
      const effectiveLive = useProgressAdjusted ? liveVal / progress : liveVal;
      blended = round1(Math.max(1, baseRatio * (1 - w) + effectiveLive * w));
      factor = round2(blended / baseRatio);
    } else {
      return item;
    }

    const cutoffShift = Math.log(Math.max(0.25, factor)) * 8;
    const cutoff = Math.round(clamp(item.pred_skd_cutoff_2026 + cutoffShift, 280, 495));
    const cutoffP10 = Math.round(clamp(item.pred_cutoff_2026_p10 + cutoffShift, 270, cutoff));
    const cutoffP90 = Math.round(clamp(item.pred_cutoff_2026_p90 + cutoffShift, cutoff, 500));
    const margin = Math.round(profile.targetSkd - cutoff);
    const oldProbSkb = Math.max(1, item.prob_lolos_skb_pct || 50);
    const newProbSkb = probSkbFromMargin(margin);
    const nipRatio = (item.prob_nip_est_pct || oldProbSkb * 0.5) / oldProbSkb;
    const newProbNip = round1(clamp((newProbSkb * nipRatio) / Math.sqrt(Math.max(0.5, factor)), 1, 95));
    const oppScore = round1(
      clamp(
        item.opportunity_score +
          (newProbSkb - oldProbSkb) * 0.35 -
          Math.log(Math.max(0.4, factor)) * 8,
        5,
        99
      )
    );

    return {
      ...item,
      pred_keketatan_2026: blended,
      pred_keketatan_2026_p10: round1(Math.max(1, item.pred_keketatan_2026_p10 * factor)),
      pred_keketatan_2026_p90: round1(Math.max(blended, item.pred_keketatan_2026_p90 * factor)),
      pred_pelamar_2026: Math.max(1, Math.round(blended * Math.max(1, item.kuota))),
      pred_skd_cutoff_2026: cutoff,
      pred_cutoff_2026_p10: cutoffP10,
      pred_cutoff_2026_p90: cutoffP90,
      margin_skd_user: margin,
      prob_lolos_skb_pct: newProbSkb,
      prob_nip_est_pct: newProbNip,
      opportunity_score: oppScore,
      live_bayes_factor: factor,
      kategori_persaingan: classifyPersaingan(blended),
    };
  });

  return {
    ok: true,
    agencies: Array.from(activeSet),
    count: updated.length,
    items: updated,
  };
}

export async function postUploadPdf(
  _files: FileList | File[]
): Promise<{ ok: boolean; total_pdf_rows: number; message: string }> {
  throw new Error(READONLY_ERROR_MSG);
}

export async function postUploadCsv(
  _file: File,
  _profile: UserProfile
): Promise<{ ok: boolean; count: number; message: string }> {
  throw new Error(READONLY_ERROR_MSG);
}

export function getExportCsvUrl(profile: UserProfile): string {
  const scen = normalizeScenario(profile.scenario);
  return `/static-data/export_ilkom_${scen}.csv`;
}

export interface SmkQueryParams {
  scenario?: "konservatif" | "moderat" | "agresif" | string;
  targetSkd?: number;
  enableBehavioral?: boolean;
  applyBknLive?: boolean;
}

export async function fetchSmkCatalog(params?: SmkQueryParams): Promise<SmkCatalogPayload> {
  const scen = normalizeScenario(params?.scenario);
  const targetSkd = params?.targetSkd ?? 380;
  const applyBknLive = params?.applyBknLive ?? true;
  const raw = await fetchStaticJson<SmkCatalogPayload>(`/static-data/smk_${scen}.json`);
  return {
    ...raw,
    items: raw.items.map((item) => adjustSmkItem(item, targetSkd, applyBknLive)),
  };
}

export async function postSmkLiveUpdate(
  liveAgencyRatios: Record<string, number>,
  weightLive: number,
  params?: SmkQueryParams
): Promise<SmkCatalogPayload> {
  const base = await fetchSmkCatalog({ ...params, applyBknLive: false });
  const w = clamp(weightLive, 0.1, 1.0);
  const items = base.items.map((item) => {
    const liveVal = liveAgencyRatios[item.kode_instansi];
    const currentRatio = item.pred_keketatan_2026 ?? 10;
    if (!liveVal || liveVal <= 0) return item;
    const blended = round1(Math.max(1, currentRatio * (1 - w) + liveVal * w));
    return {
      ...item,
      pred_keketatan_2026: blended,
      pred_pelamar_2026: Math.max(1, Math.round(blended * Math.max(1, item.kuota))),
      live_bayes_factor: round2(blended / Math.max(1, currentRatio)),
      kategori_persaingan: classifyPersaingan(blended),
    };
  });
  return { ...base, items };
}

export async function postSmkUploadPdf(
  _files: FileList | File[]
): Promise<{
  ok: boolean;
  added_rows: number;
  total_real_pdf_rows: number;
  metrics: Record<string, number | null>;
  message: string;
}> {
  throw new Error(READONLY_ERROR_MSG);
}

export function getSmkExportCsvUrl(params?: SmkQueryParams): string {
  const scen = normalizeScenario(params?.scenario);
  return `/static-data/export_smk_${scen}.csv`;
}

export interface S1MajorQueryParams {
  scenario?: "konservatif" | "moderat" | "agresif" | string;
  targetSkd?: number;
  enableBehavioral?: boolean;
  applyBknLive?: boolean;
}

export async function fetchS1MajorCatalog(
  major: S1MajorKey,
  params?: S1MajorQueryParams
): Promise<S1MajorCatalogPayload> {
  const scen = normalizeScenario(params?.scenario);
  const targetSkd = params?.targetSkd ?? 400;
  const applyBknLive = params?.applyBknLive ?? true;
  const raw = await fetchStaticJson<S1MajorCatalogPayload>(
    `/static-data/major_${major}_${scen}.json`
  );
  return {
    ...raw,
    items: raw.items.map((item) => adjustS1MajorItem(item, targetSkd, applyBknLive)),
  };
}

export async function postS1MajorLiveUpdate(
  major: S1MajorKey,
  liveAgencyRatios: Record<string, number>,
  weightLive: number,
  params?: S1MajorQueryParams
): Promise<S1MajorCatalogPayload> {
  const base = await fetchS1MajorCatalog(major, { ...params, applyBknLive: false });
  const w = clamp(weightLive, 0.1, 1.0);
  const items = base.items.map((item) => {
    const liveVal = liveAgencyRatios[item.kode_instansi];
    if (!liveVal || liveVal <= 0) return item;
    const blended = round1(Math.max(1, item.pred_keketatan_2026 * (1 - w) + liveVal * w));
    return {
      ...item,
      pred_keketatan_2026: blended,
      pred_pelamar_2026: Math.max(1, Math.round(blended * Math.max(1, item.kuota))),
      live_bayes_factor: round2(blended / Math.max(1, item.pred_keketatan_2026)),
      kategori_persaingan: classifyPersaingan(blended),
    };
  });
  return { ...base, items };
}

export async function postS1MajorSimulate(
  major: S1MajorKey,
  payload: Record<string, unknown>
): Promise<{ item: S1MajorFormation }> {
  const scen = normalizeScenario(String(payload.scenario ?? "moderat"));
  const targetSkd = Number(payload.target_skd ?? 400);
  const catalog = await fetchS1MajorCatalog(major, {
    scenario: scen,
    targetSkd,
    applyBknLive: Boolean(payload.apply_bkn_live ?? true),
  });

  const kodeInst = String(payload.kode_instansi ?? "").toUpperCase();
  const jabatanGroup = String(payload.jabatan_group ?? "");
  const provinsi = String(payload.provinsi ?? "");
  const kuota = Math.max(1, Number(payload.kuota ?? 3));
  const nMajors = Math.max(1, Number(payload.n_eligible_majors ?? 5));
  const minIpk = Number(payload.min_ipk ?? 3.0);
  const wajibToefl = payload.wajib_toefl ? 1 : 0;
  const wajibAkred = payload.wajib_akreditasi_a ? 1 : 0;
  const jalur = String(payload.jalur_formasi ?? "Umum");

  const sameInst = catalog.items.filter((x) => x.kode_instansi === kodeInst);
  const pool = sameInst.length > 0 ? sameInst : catalog.items;
  const ref =
    pool.find((x) => x.jabatan_group === jabatanGroup && x.provinsi === provinsi) ??
    pool.find((x) => x.jabatan_group === jabatanGroup) ??
    pool.find((x) => x.provinsi === provinsi) ??
    pool[0];

  const quotaScale = Math.pow(Math.max(1, ref.kuota) / kuota, 0.28);
  const majorScale = Math.pow(nMajors / Math.max(1, ref.n_eligible_majors), 0.16);
  const filterBonus =
    (wajibToefl ? 0.78 : 1) *
    (wajibAkred ? 0.9 : 1) *
    (minIpk >= 3.25 ? 0.88 : 1) *
    (jalur !== "Umum" ? 0.55 : 1);

  const simRatio = round1(
    clamp(ref.pred_keketatan_2026 * quotaScale * majorScale * filterBonus, 1.2, 250)
  );
  const cutoffDelta = Math.round(
    Math.log(Math.max(0.35, simRatio / Math.max(1, ref.pred_keketatan_2026))) * 9
  );
  const simCutoff = Math.round(clamp(ref.pred_skd_cutoff_2026 + cutoffDelta, 285, 495));

  const draft: S1MajorFormation = {
    ...ref,
    formasi_id: `SIM-${major.toUpperCase()}-001`,
    kode_instansi: kodeInst || ref.kode_instansi,
    jabatan: jabatanGroup || ref.jabatan,
    jabatan_title: jabatanGroup || ref.jabatan_title,
    jabatan_group: jabatanGroup || ref.jabatan_group,
    provinsi: provinsi || ref.provinsi,
    jalur_formasi: jalur,
    kuota,
    n_eligible_majors: nMajors,
    min_ipk: minIpk,
    wajib_toefl: wajibToefl,
    wajib_akreditasi_a: wajibAkred,
    pred_keketatan_2026: simRatio,
    pred_keketatan_2026_p10: round1(Math.max(1, simRatio * 0.72)),
    pred_keketatan_2026_p90: round1(simRatio * 1.35),
    pred_pelamar_2026: Math.max(1, Math.round(simRatio * kuota)),
    pred_skd_cutoff_2026: simCutoff,
    pred_cutoff_2026_p10: Math.round(clamp(simCutoff - 15, 275, simCutoff)),
    pred_cutoff_2026_p90: Math.round(clamp(simCutoff + 15, simCutoff, 500)),
    kategori_persaingan: classifyPersaingan(simRatio),
    alasan_prediksi: `Simulasi ${catalog.major_label} berdasar baseline ML ${ref.kode_instansi} (${ref.jabatan_group}) dengan kuota ${kuota} kursi & ${nMajors} prodi saingan.`,
  };

  return { item: adjustS1MajorItem(draft, targetSkd) };
}

export async function postS1MajorUploadPdf(
  _major: S1MajorKey,
  _files: FileList | File[]
): Promise<{
  ok: boolean;
  added_rows: number;
  total_real_pdf_rows: number;
  metrics: Record<string, number | null>;
  message: string;
}> {
  throw new Error(READONLY_ERROR_MSG);
}

export function getS1MajorExportCsvUrl(
  major: S1MajorKey,
  params?: S1MajorQueryParams
): string {
  const scen = normalizeScenario(params?.scenario);
  return `/static-data/export_major_${major}_${scen}.csv`;
}

export function formatRatio(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `1 : ${v.toFixed(1)}`;
}

export function formatPct(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v.toFixed(1)}%`;
}

export function formatSalary(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `Rp ${v.toFixed(1)} jt`;
}

export function formatInt(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return Math.round(v).toLocaleString("id-ID");
}

export function probColorClass(prob: number): {
  badge: string;
  bar: string;
  text: string;
  label: string;
} {
  if (prob >= 60) {
    return {
      badge:
        "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/25",
      bar: "bg-emerald-500",
      text: "text-emerald-600 dark:text-emerald-400",
      label: "Peluang Tinggi",
    };
  }
  if (prob >= 35) {
    return {
      badge:
        "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/25",
      bar: "bg-amber-500",
      text: "text-amber-600 dark:text-amber-400",
      label: "Menengah",
    };
  }
  return {
    badge:
      "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/25",
    bar: "bg-rose-500",
    text: "text-rose-600 dark:text-rose-400",
    label: "Kompetitif",
  };
}

export function sourceBadgeClass(tier: "official" | "projected"): string {
  if (tier === "official") {
    return "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-400/25";
  }
  return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40";
}