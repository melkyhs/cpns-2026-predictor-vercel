export type NavTab =
  | "recommendations"
  | "compare"
  | "agencies"
  | "regions"
  | "simulator"
  | "datacenter"
  | "psikologi"
  | "manajemen"
  | "smk";

export type S1MajorKey = "psikologi" | "manajemen";

export type RegionPreset = "Semua Indonesia" | "Khusus Kalimantan" | "Luar Jawa" | "Jawa & DKI";

export interface UserProfile {
  targetSkd: number;
  userIpk: number;
  hasToefl: boolean;
  hasCertIt: boolean;
  akredA: boolean;
  eligibleJalur: string[];
  regionPreset: RegionPreset;
  scenario: "konservatif" | "moderat" | "agresif";
  useCustomMult: boolean;
  customMult: number;
  enableBehavioral: boolean;
  enableLiveBkn: boolean;
}

export interface FormasiPrediction {
  formasi_id: string;
  tahun: number;
  kode_instansi: string;
  instansi: string;
  nama_instansi: string;
  jabatan: string;
  jabatan_title: string;
  jabatan_group: string;
  unit_kerja_short: string;
  unit_kerja_full: string;
  provinsi: string;
  pulau: string;
  jalur_formasi: string;
  kuota: number;
  n_eligible_majors: number;
  pendidikan_raw: string | null;
  min_ipk: number;
  wajib_toefl: number;
  wajib_sertifikat_it: number;
  wajib_akreditasi_a: number;
  gaji_min_juta: number;
  gaji_max_juta: number;
  gaji_mid_juta: number;
  salary_to_ump_ratio: number;
  source_2026: string;
  source_label: string;
  source_tier: "official" | "projected";
  is_kantor_pusat_jakarta: number;
  is_unit_vertikal_daerah: number;
  has_explicit_location_name: number;
  is_ambiguous_hq_unit: number;
  is_niche_technical_upt: number;
  is_jawa: number;
  is_3t_timur: number;
  is_pooled_nasional: number;
  allow_skd_reuse: number;
  skb_non_cat_gugur: number;
  ikatan_dinas_tahun: number;
  admin_hassle_level: number;
  n_sibling_units: number;
  instansi_rasio_2024: number;
  tukin_tier_1_5: number;
  popularitas_tier: string;
  ui_discoverability_2026: number;
  social_fullcat_factor: number;
  admin_hassle_factor: number;
  placement_uncertainty_factor: number;
  supply_quota_saturation: number;
  cannibalization_factor: number;
  trends_momentum_factor: number;
  viral_alert_factor: number;
  social_trends_factor: number;
  trend_2026_index: number | null;
  trend_2024_peak: number | null;
  trends_status_label: string;
  viral_alert_level: string;
  behavioral_2026_factor: number;
  behavioral_cutoff_shift: number;
  pred_keketatan_2024_base: number;
  multiplier_tanpa_pemda_2026: number;
  pred_keketatan_2026: number;
  pred_keketatan_2026_p10: number;
  pred_keketatan_2026_p90: number;
  pred_pelamar_2026: number;
  pred_skd_cutoff_2026: number;
  pred_cutoff_2026_p10: number;
  pred_cutoff_2026_p90: number;
  margin_skd_user: number;
  prob_lolos_skb_pct: number;
  prob_nip_est_pct: number;
  skb_risk_label: string;
  skb_ilkom_fit: string;
  optimalisasi_potential: string;
  kategori_persaingan: string;
  opportunity_score: number;
  persentil_tersepi: number;
  alasan_prediksi: string;
  live_bayes_factor?: number;
}

export interface OfficialAgencySummary {
  no: number;
  kode_instansi: string;
  nama_resmi: string;
  buka_s1_ilkom: boolean;
  is_live: boolean;
  status_kind: "live_open" | "live_zero" | "projected";
  status_label: string;
  n_formasi: number;
  total_kursi: number;
  median_saingan: number | null;
  best_prob_skb: number | null;
  skb_label: string;
  trend_2024_peak: number | null;
  trend_2026_recent: number | null;
  trends_momentum_factor: number | null;
  trends_status_label: string;
  viral_level: string;
  live_pelamar: number | null;
  live_submit: number | null;
  live_kuota_total: number | null;
  live_ratio_interim: number | null;
  live_submit_conv_pct: number | null;
  live_bayes_factor: number | null;
  live_signal_status: string | null;
  catatan: string;
}

export interface BknLiveAgencyMetric {
  instansi: string;
  pelamar: number;
  submit: number;
  kuota_2026: number;
  live_ratio_interim: number;
  submit_ratio_interim: number;
  submit_conversion_pct: number;
  rasio_2024: number;
  projected_final_ratio: number;
  bayes_factor: number;
  confidence: number;
  signal_status: string;
}

export interface BknLiveSnapshotPayload {
  available: boolean;
  as_of: string;
  as_of_label: string;
  source: string;
  estimated_national_progress: number;
  progress_scale: number;
  total_pelamar: number;
  total_submit: number;
  total_kuota: number;
  overall_conversion_pct: number;
  overall_ratio_interim: number;
  n_agencies: number;
  agencies: Record<string, BknLiveAgencyMetric>;
}

export interface BpsProvince {
  provinsi: string;
  pulau: string;
  is_jawa: number;
  is_3t_timur: number;
  penduduk_juta: number;
  tpt_2025_pct: number;
  ump_2026_juta: number;
  estimasi_lulusan_it_tahunan: number;
  it_supply_pressure: number;
}

export interface TrendsAgencyRow {
  kode_instansi: string;
  is_live_sscasn: boolean;
  trend_2024_peak: number;
  trend_2026_recent: number;
  trends_momentum_factor: number;
  trends_status_label: string;
}

export interface CalibrationBacktestRow {
  target_skd: number;
  mean_pred_prob_pct: number;
  actual_pass_rate_pct: number;
  abs_gap_pct: number;
  brier_score: number;
}

export interface BootstrapPayload {
  official_agencies: OfficialAgencySummary[];
  scenarios: Record<
    string,
    { label: string; macro_multiplier: number; description: string }
  >;
  bps_provinces: BpsProvince[];
  inst_options: Array<{
    kode_instansi: string;
    nama_resmi: string;
    instansi_rasio_2024: number;
  }>;
  live_meta: {
    fetched_at: string;
    fetched_at_wib: string;
    total_live_agencies: number;
    s1_ilkom_rows: number;
    s1_ilkom_kebutuhan: number;
    zero_ilkom_live_count: number;
  };
  trends: {
    fetched_at: string;
    fetched_at_wib: string;
    n_agencies_fetched: number;
    agencies: TrendsAgencyRow[];
  };
  viral_alerts: Record<string, string>;
  bkn_live_snapshot: BknLiveSnapshotPayload;
  model: {
    metrics: Record<string, number>;
    n_real_pdf_agencies: number;
    calibration_backtest: CalibrationBacktestRow[];
    feature_importance: Array<{ feature: string; label: string; importance: number }>;
  };
  unmapped_upts: Array<{ kode_instansi: string; lokasi_raw: string }>;
}

export interface SmkFormation {
  formasi_id: string;
  kode_instansi: string;
  instansi: string;
  nama_instansi: string;
  jabatan: string;
  jabatan_title: string;
  unit_kerja_short: string;
  unit_kerja_full: string;
  lokasi_raw: string;
  provinsi: string;
  pulau: string;
  jalur_formasi: string;
  kuota: number;
  usia_min: number;
  usia_max: number;
  gaji_min_juta: number;
  gaji_max_juta: number;
  gaji_mid_juta: number;
  pendidikan_raw: string;
  kelayakan_smk: string;
  kategori_peran: string;
  butuh_sertifikat_khusus: boolean;
  is_specific_smk_major?: number;
  persyaratan_wajib: string[];
  persyaratan_opsional: string[];
  skor_peluang_smk: number;
  kategori_saingan_smk: string;
  alasan_ringkas: string;
  is_disabilitas: number;
  // Output Full 2-Stage ML SLTA
  pred_keketatan_2024_base?: number;
  pred_keketatan_2026?: number;
  pred_keketatan_2026_p10?: number;
  pred_keketatan_2026_p90?: number;
  pred_pelamar_2026?: number;
  pred_skd_cutoff_2026?: number;
  pred_cutoff_2026_p10?: number;
  pred_cutoff_2026_p90?: number;
  margin_skd_user?: number;
  prob_lolos_skb_pct?: number;
  prob_nip_est_pct?: number;
  opportunity_score?: number;
  kategori_persaingan?: string;
  n_sibling_units?: number;
  optimalisasi_potential?: string;
  skb_risk_label?: string;
  small_quota_factor?: number;
  supply_saturation_factor?: number;
  role_shift_2026_factor?: number;
  live_bayes_factor?: number;
  alasan_prediksi?: string;
}

export interface SmkCatalogSummary {
  total_rows: number;
  total_seats: number;
  tkr_specific_rows: number;
  tkr_specific_seats: number;
  kalimantan_rows: number;
  kalimantan_seats: number;
  no_special_cert_seats: number;
  unmapped_count: number;
  median_saingan?: number | null;
  avg_prob_skb?: number | null;
  n_real_pdf_rows?: number;
  agency_counts: Array<{
    kode_instansi: string;
    nama_instansi: string;
    n_rows: number;
    total_seats: number;
  }>;
}

export interface SmkCatalogPayload {
  summary: SmkCatalogSummary;
  model_metrics?: Record<string, number | null>;
  uncertainty?: Record<string, number>;
  calibration_backtest?: CalibrationBacktestRow[];
  feature_importance?: Array<{ feature: string; label: string; importance: number }>;
  pdf_sources?: Array<{ kode_instansi: string; source_file: string; n_rows: number }>;
  scenarios?: Record<string, { label: string; macro_multiplier: number; description: string }>;
  items: SmkFormation[];
}

export interface S1MajorFormation {
  formasi_id: string;
  kode_instansi: string;
  instansi: string;
  nama_instansi: string;
  jabatan: string;
  jabatan_title: string;
  jabatan_group: string;
  unit_kerja_short: string;
  unit_kerja_full: string;
  lokasi_raw: string;
  provinsi: string;
  pulau: string;
  jalur_formasi: string;
  kuota: number;
  usia_min: number;
  usia_max: number;
  min_ipk: number;
  wajib_toefl: number;
  wajib_akreditasi_a: number;
  gaji_min_juta: number;
  gaji_max_juta: number;
  gaji_mid_juta: number;
  salary_to_ump_ratio: number;
  pendidikan_raw: string;
  kelayakan_label: string;
  is_exact_nomenclature: number;
  n_eligible_majors: number;
  competitor_pool_index: number;
  persyaratan_wajib: string[];
  persyaratan_opsional: string[];
  is_disabilitas: number;
  is_iconic_exclusive_funnel: number;
  tukin_tier_1_5: number;
  pred_keketatan_2024_base: number;
  multiplier_tanpa_pemda_2026: number;
  pred_keketatan_2026: number;
  pred_keketatan_2026_p10: number;
  pred_keketatan_2026_p90: number;
  pred_pelamar_2026: number;
  pred_skd_cutoff_2026: number;
  pred_cutoff_2026_p10: number;
  pred_cutoff_2026_p90: number;
  margin_skd_user: number;
  prob_lolos_skb_pct: number;
  prob_nip_est_pct: number;
  opportunity_score: number;
  kategori_persaingan: string;
  skb_fit_label: string;
  skb_risk_label: string;
  n_sibling_units: number;
  optimalisasi_potential: string;
  ui_discoverability_2026: number;
  social_fullcat_factor: number;
  admin_hassle_factor: number;
  supply_quota_saturation: number;
  small_quota_factor: number;
  iconic_funnel_factor: number;
  social_trends_factor: number;
  live_bayes_factor: number;
  alasan_prediksi: string;
}

export interface S1MajorCatalogSummary {
  total_rows: number;
  total_seats: number;
  exact_nomenclature_rows: number;
  exact_nomenclature_seats: number;
  kalimantan_rows: number;
  kalimantan_seats: number;
  no_toefl_seats: number;
  unmapped_count: number;
  median_saingan: number | null;
  avg_prob_skb: number | null;
  n_real_pdf_rows: number;
  agency_counts: Array<{
    kode_instansi: string;
    nama_instansi: string;
    n_rows: number;
    total_seats: number;
  }>;
}

export interface S1MajorCatalogPayload {
  major_key: S1MajorKey;
  major_label: string;
  summary: S1MajorCatalogSummary;
  model_metrics: Record<string, number | null>;
  uncertainty: Record<string, number>;
  calibration_backtest: CalibrationBacktestRow[];
  feature_importance: Array<{ feature: string; label: string; importance: number }>;
  pdf_sources: Array<{ kode_instansi: string; source_file: string; n_rows: number }>;
  scenarios: Record<string, { label: string; macro_multiplier: number; description: string }>;
  jabatan_groups: string[];
  inst_options: Array<{ kode_instansi: string; nama_instansi: string; n_rows: number; total_seats: number }>;
  items: S1MajorFormation[];
}
