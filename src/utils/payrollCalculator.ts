import * as XLSX from 'xlsx';
import type {
  AttendanceLogRecord,
  BpjsContributionBearer,
  BpjsSegmentType,
  EmployeeRecord,
  EntityRecord,
  IncentiveSchemeType,
  LeaveAbsenceRecord,
  ThrEligibilityType,
  WageBasisType,
} from '../data/masterAdminData';
import { formatRupiahDot } from './pkwtDocument';

export type {
  BpjsContributionBearer,
  BpjsSegmentType,
  IncentiveSchemeType,
  ThrEligibilityType,
  WageBasisType,
};

export type PtkpStatus = 'TK/0' | 'TK/1' | 'TK/2' | 'TK/3' | 'K/0' | 'K/1' | 'K/2' | 'K/3';

export type BaseSalarySourceTag =
  | 'Override Kontrak Individu'
  | 'Rate Card Klien & Posisi'
  | 'UMR Wilayah Penempatan'
  | 'Default Base Klien';

export type PayrollCalculationSource =
  | 'Dihitung Aplikasi'
  | 'Import Excel (Variabel)'
  | 'Import Excel (Override Final)';

export type PayrollRunStatus = 'Draft' | 'Menunggu ACC' | 'Disetujui' | 'Ditolak';

export type PayrollSettlementType = 'Reguler' | 'Final Settlement (Resign)';

export interface RegionalWageTier {
  id: string;
  name: string;
  areaKeywords: string[];
  umrMonthly: number;
  isCustom?: boolean;
}

export interface JkkRiskTierOption {
  id: string;
  label: string;
  rate: number;
  description: string;
}

export const JKK_RISK_TIERS: JkkRiskTierOption[] = [
  {
    id: 'jkk-1',
    label: 'Sangat Rendah (0,24%)',
    rate: 0.0024,
    description: 'Administrasi, back-office, keuangan & perbankan',
  },
  {
    id: 'jkk-2',
    label: 'Rendah (0,54%)',
    rate: 0.0054,
    description: 'Sales lapangan ringan, SPG/SPB, kurir dokumen',
  },
  {
    id: 'jkk-3',
    label: 'Sedang (0,89%)',
    rate: 0.0089,
    description: 'Gudang logistik, teknisi perawatan, manufaktur ringan',
  },
  {
    id: 'jkk-4',
    label: 'Tinggi (1,27%)',
    rate: 0.0127,
    description: 'Driver armada berat, operasional lapangan risiko tinggi',
  },
  {
    id: 'jkk-5',
    label: 'Sangat Tinggi (1,74%)',
    rate: 0.0174,
    description: 'Konstruksi, pertambangan & proyek berisiko tinggi',
  },
];

export const BPJS_SEGMENT_OPTIONS: Array<{
  value: BpjsSegmentType;
  label: string;
  summary: string;
}> = [
  {
    value: 'PU Lengkap',
    label: 'PU Lengkap (Kes + JHT + JP + JKK + JKM)',
    summary: 'Penerima Upah penuh: BPJS Kes 1%/4%, JHT 2%/3,7%, JP 1%/2%, JKK & JKM',
  },
  {
    value: 'PU Tanpa JP',
    label: 'PU Tanpa JP (Kes + JHT + JKK + JKM)',
    summary: 'Penerima Upah tanpa Jaminan Pensiun (JP = Rp 0)',
  },
  {
    value: 'BPU JKK + JKM',
    label: 'BPU — JKK + JKM (Flat Rp 16.800/bln)',
    summary: 'Bukan Penerima Upah / Mitra lepas: iuran flat JKK + JKM',
  },
  {
    value: 'BPU JKK + JKM + JHT',
    label: 'BPU — JKK + JKM + JHT (Flat Rp 36.800/bln)',
    summary: 'Bukan Penerima Upah / Mitra lepas termasuk tabungan JHT flat',
  },
  {
    value: 'Non-BPJS',
    label: 'Non-BPJS (Rp 0)',
    summary: 'Belum terdaftar / dikecualikan dari potongan BPJS periode ini',
  },
];

export interface IncentiveTierRule {
  id: string;
  label: string;
  minPct: number;
  bonus: number;
}

export const DEFAULT_INCENTIVE_TIERS: IncentiveTierRule[] = [
  { id: 'tier-gold', label: 'Tier A (>= 120% Target)', minPct: 120, bonus: 1750000 },
  { id: 'tier-silver', label: 'Tier B (100–119% Target)', minPct: 100, bonus: 1000000 },
  { id: 'tier-bronze', label: 'Tier C (80–99% Target)', minPct: 80, bonus: 500000 },
];

export interface ClientPayrollRule {
  entityName: string;
  cutoffMode: 'calendar' | 'custom';
  cutoffStartDay: number;
  cutoffEndDay: number;
  paydayDay: number;
  paydayNextMonth?: boolean;
  workingDaysPerMonth: number;
  defaultBpjsSegment: BpjsSegmentType;
  defaultBpjsBearer: BpjsContributionBearer;
  jkkRiskRate: number;
  bpuJkkJkmFee: number;
  bpuFullFee: number;
  defaultWageBasis?: WageBasisType;
  defaultDailyRate?: number;
  dailyMealTransportRate?: number;
  defaultThrEligibility?: ThrEligibilityType;
  thrPolicyFixedAmount?: number;
  incentiveScheme?: IncentiveSchemeType;
  attendanceBonusAmount?: number;
  attendanceBonusMaxLateCount?: number;
  attendanceBonusRequireZeroAlpha?: boolean;
  incentiveUnitRate?: number;
  incentiveTiers?: IncentiveTierRule[];
}

export interface PayrollCutoffWindow {
  period: string;
  startIso: string;
  endIso: string;
  label: string;
  shortLabel: string;
  paydayIso: string;
  paydayLabel: string;
  cutoffMode: 'calendar' | 'custom';
  workingDaysPerMonth: number;
}

export interface PayrollTariffConfig {
  bpjsKesEmpRate: number;
  bpjsKesCompRate: number;
  bpjsKesWageCap: number;
  bpjsJhtEmpRate: number;
  bpjsJhtCompRate: number;
  bpjsJpEmpRate: number;
  bpjsJpCompRate: number;
  bpjsJpWageCap: number;
  bpjsJkkCompRate: number;
  bpjsJkmCompRate: number;
  workingDaysPerMonth: number;
  alphaDeductionMode: 'prorate-base' | 'fixed';
  alphaFixedPerDay: number;
  lateDeductionPerMinute: number;
  pph21Enabled: boolean;
  pph21Scheme: 'Gross' | 'Nett (Ditanggung Perusahaan)';
  regionalTiers: RegionalWageTier[];
  clientRules?: ClientPayrollRule[];
}

export interface BaseSalaryResolution {
  baseSalary: number;
  sourceTag: BaseSalarySourceTag;
  regionName: string;
  umrReference: number;
  belowUmrWarning: boolean;
}

export interface PayrollSlipEditableInput {
  baseSalaryOverride?: number;
  prorataDaysOverride?: number;
  wageBasisOverride?: WageBasisType;
  dailyRateOverride?: number;
  presentDaysOverride?: number;
  fixedAllowance?: number;
  variableAllowance?: number;
  attendanceAllowanceOverride?: number;
  overtimePay?: number;
  overtimeWorkdayHours?: number;
  overtimeHolidayHours?: number;
  incentiveBonus?: number;
  incentiveSchemeOverride?: IncentiveSchemeType;
  incentiveUnits?: number;
  incentiveAchievementPct?: number;
  thrAmountOverride?: number;
  thrEligibilityOverride?: ThrEligibilityType;
  includeThrOverride?: boolean;
  pkwtCompensation?: number;
  otherCompensation?: number;
  loanKasbonDeduction?: number;
  otherDeduction?: number;
  alphaDaysOverride?: number;
  lateMinutesOverride?: number;
  bpjsSegmentOverride?: BpjsSegmentType;
  bpjsBearerOverride?: BpjsContributionBearer;
  bpjsBpuFeeOverride?: number;
  notes?: string;
}

export interface PayrollSlipRecord {
  id: string; // composite unique key `${period}::${employeeId}` (anti-double)
  period: string; // e.g. '2026-11'
  periodLabel: string; // e.g. 'November 2026'
  employeeId: string;
  employeeCode: string;
  fullName: string;
  position: string;
  department: string;
  employmentType: 'Internal' | 'Penempatan Klien';
  entityName: string;
  placementName: string;
  placementArea: string;
  ptkpStatus: PtkpStatus;
  npwpNumber: string;
  bpjsKesehatanNumber: string;
  bpjsKetenagakerjaanNumber: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  calculationSource: PayrollCalculationSource;
  sourceFileName?: string;
  baseSalarySourceTag: BaseSalarySourceTag;
  regionName: string;
  umrReference: number;
  belowUmrWarning: boolean;
  excelBaseMismatchWarning?: string;
  employeeStatusAtCalculation?: 'Aktif' | 'Probation' | 'Resign' | 'Nonaktif';
  settlementType?: PayrollSettlementType;
  resignDate?: string;
  prorataActiveDays?: number;
  prorataTotalDays?: number;
  fullBaseSalary?: number;
  // Pay Group & Automation Metadata
  wageBasis?: WageBasisType;
  dailyRate?: number;
  presentDaysCount?: number;
  lateCount?: number;
  joinProrated?: boolean;
  attendanceAllowance?: number;
  thrEligibility?: ThrEligibilityType;
  thrAmount?: number;
  includeThr?: boolean;
  incentiveScheme?: IncentiveSchemeType;
  incentiveUnits?: number;
  incentiveAchievementPct?: number;
  overtimeWorkdayHours?: number;
  overtimeHolidayHours?: number;
  overtimeHourlyRate?: number;
  autoPkwtCompTriggered?: boolean;
  // Earnings & Compensation
  baseSalary: number;
  fixedAllowance: number;
  variableAllowance: number;
  overtimePay: number;
  incentiveBonus: number;
  pkwtCompensation: number;
  otherCompensation: number;
  grossIncome: number;
  // Employee Deductions
  bpjsKesEmployee: number;
  bpjsTkJhtEmployee: number;
  bpjsTkJpEmployee: number;
  bpjsBpuEmployee?: number;
  pph21Employee: number;
  alphaDaysCount: number;
  alphaDeduction: number;
  lateMinutesCount: number;
  lateDeduction: number;
  loanKasbonDeduction: number;
  otherDeduction: number;
  totalDeductions: number;
  // Company Contributions (info & cost-to-company)
  bpjsKesCompany: number;
  bpjsTkJhtCompany: number;
  bpjsTkJpCompany: number;
  bpjsTkJkkCompany: number;
  bpjsTkJkmCompany: number;
  bpjsBpuCompany?: number;
  pph21CompanySubsidy: number;
  totalCompanyCost: number;
  // Cut-Off & BPJS Policy Metadata
  cutoffStartIso?: string;
  cutoffEndIso?: string;
  cutoffLabel?: string;
  paydayLabel?: string;
  bpjsSegment?: BpjsSegmentType;
  bpjsContributionBearer?: BpjsContributionBearer;
  jkkRiskRate?: number;
  // Net
  takeHomePay: number;
  // Status & Lock
  status: PayrollRunStatus;
  pkwtContractClaimedNumber?: string;
  notes?: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface PayrollAnomalyItem {
  id: string;
  severity: 'critical' | 'warning';
  category:
    | 'rekening-ganda'
    | 'rekening-kosong'
    | 'bawah-umr'
    | 'selisih-thp'
    | 'potongan-ekstrem'
    | 'harian-nol-hadir';
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  entityName: string;
  title: string;
  detail: string;
}

export interface PayrollPeriodRun {
  runKey?: string; // `${period}::${entityScope || 'Semua'}`
  period: string;
  periodLabel: string;
  entityScope?: string; // 'Semua' or specific entityName
  cutoffSummary?: string;
  status: PayrollRunStatus;
  locked: boolean;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedReason?: string;
  approvalRequestId?: string;
  totalEmployees: number;
  totalGross: number;
  totalCompensation: number;
  totalBpjsEmployee: number;
  totalPph21: number;
  totalDeductions: number;
  totalThp: number;
  totalCompanyCost: number;
  sourceSummary: string;
}

export type ExcelImportMode = 'variable-merge' | 'full-override';

export interface ExcelStagingRow {
  rowNumber: number;
  rawCode: string;
  rawName: string;
  status: 'valid' | 'warning' | 'duplicate' | 'error';
  message: string;
  matchedEmployeeId?: string;
  matchedEmployeeCode?: string;
  matchedEmployeeName?: string;
  excelBaseSalary?: number;
  masterBaseSalary?: number;
  slip?: PayrollSlipRecord;
}

export interface ExcelImportPreviewResult {
  fileName: string;
  mode: ExcelImportMode;
  totalRows: number;
  validCount: number;
  warningCount: number;
  duplicateCount: number;
  errorCount: number;
  rows: ExcelStagingRow[];
}

export const INITIAL_REGIONAL_WAGE_TIERS: RegionalWageTier[] = [
  {
    id: 'umr-jkt',
    name: 'UMR DKI Jakarta',
    areaKeywords: ['jakarta', 'dki', 'jabodetabek'],
    umrMonthly: 5396761,
  },
  {
    id: 'umr-bodebek',
    name: 'UMK Bodetabek / Karawang',
    areaKeywords: ['bekasi', 'tangerang', 'bogor', 'depok', 'karawang'],
    umrMonthly: 5250000,
  },
  {
    id: 'umr-sby',
    name: 'UMK Surabaya & Ring 1 Jatim',
    areaKeywords: ['surabaya', 'jawa timur', 'sidoarjo', 'gresik'],
    umrMonthly: 4961753,
  },
  {
    id: 'umr-bdg',
    name: 'UMK Bandung & Jawa Barat',
    areaKeywords: ['bandung', 'jawa barat', 'cimahi'],
    umrMonthly: 4482914,
  },
  {
    id: 'umr-daerah-35',
    name: 'UMK Daerah / Jawa Tengah (Rp 3,5 Jt)',
    areaKeywords: ['semarang', 'solo', 'surakarta', 'yogyakarta', 'jogja', 'daerah', 'jawa tengah'],
    umrMonthly: 3500000,
  },
  {
    id: 'umr-custom',
    name: 'Nominal Khusus / Kesepakatan PKS',
    areaKeywords: ['khusus', 'custom', 'pks'],
    umrMonthly: 0,
    isCustom: true,
  },
];

export const INITIAL_CLIENT_PAYROLL_RULES: ClientPayrollRule[] = [
  {
    entityName: 'Kantor Pusat Operasional',
    cutoffMode: 'custom',
    cutoffStartDay: 21,
    cutoffEndDay: 20,
    paydayDay: 25,
    paydayNextMonth: false,
    workingDaysPerMonth: 22,
    defaultBpjsSegment: 'PU Lengkap',
    defaultBpjsBearer: 'Karyawan & Perusahaan',
    jkkRiskRate: 0.0024,
    bpuJkkJkmFee: 16800,
    bpuFullFee: 36800,
    defaultWageBasis: 'Bulanan',
    defaultDailyRate: 0,
    dailyMealTransportRate: 0,
    defaultThrEligibility: 'Otomatis',
    thrPolicyFixedAmount: 0,
    incentiveScheme: 'Manual',
    attendanceBonusAmount: 0,
    attendanceBonusMaxLateCount: 0,
    attendanceBonusRequireZeroAlpha: true,
    incentiveUnitRate: 0,
    incentiveTiers: DEFAULT_INCENTIVE_TIERS,
  },
  {
    entityName: 'Pusat Rekrutmen & Pelatihan',
    cutoffMode: 'custom',
    cutoffStartDay: 21,
    cutoffEndDay: 20,
    paydayDay: 25,
    paydayNextMonth: false,
    workingDaysPerMonth: 22,
    defaultBpjsSegment: 'PU Lengkap',
    defaultBpjsBearer: 'Karyawan & Perusahaan',
    jkkRiskRate: 0.0024,
    bpuJkkJkmFee: 16800,
    bpuFullFee: 36800,
    defaultWageBasis: 'Bulanan',
    defaultDailyRate: 0,
    dailyMealTransportRate: 0,
    defaultThrEligibility: 'Otomatis',
    thrPolicyFixedAmount: 0,
    incentiveScheme: 'Manual',
    attendanceBonusAmount: 0,
    attendanceBonusMaxLateCount: 0,
    attendanceBonusRequireZeroAlpha: true,
    incentiveUnitRate: 0,
    incentiveTiers: DEFAULT_INCENTIVE_TIERS,
  },
  {
    entityName: 'Adira Finance — Penempatan Regional',
    cutoffMode: 'custom',
    cutoffStartDay: 21,
    cutoffEndDay: 20,
    paydayDay: 25,
    paydayNextMonth: false,
    workingDaysPerMonth: 22,
    defaultBpjsSegment: 'PU Lengkap',
    defaultBpjsBearer: 'Karyawan & Perusahaan',
    jkkRiskRate: 0.0054,
    bpuJkkJkmFee: 16800,
    bpuFullFee: 36800,
    defaultWageBasis: 'Bulanan',
    defaultDailyRate: 0,
    dailyMealTransportRate: 0,
    defaultThrEligibility: 'Otomatis',
    thrPolicyFixedAmount: 0,
    incentiveScheme: 'Manual',
    attendanceBonusAmount: 0,
    attendanceBonusMaxLateCount: 0,
    attendanceBonusRequireZeroAlpha: true,
    incentiveUnitRate: 0,
    incentiveTiers: DEFAULT_INCENTIVE_TIERS,
  },
  {
    entityName: 'BAF — Layanan Operasional Cabang',
    cutoffMode: 'custom',
    cutoffStartDay: 26,
    cutoffEndDay: 25,
    paydayDay: 1,
    paydayNextMonth: true,
    workingDaysPerMonth: 22,
    defaultBpjsSegment: 'PU Lengkap',
    defaultBpjsBearer: 'Karyawan & Perusahaan',
    jkkRiskRate: 0.0024,
    bpuJkkJkmFee: 16800,
    bpuFullFee: 36800,
    defaultWageBasis: 'Bulanan',
    defaultDailyRate: 0,
    dailyMealTransportRate: 0,
    defaultThrEligibility: 'Otomatis',
    thrPolicyFixedAmount: 0,
    incentiveScheme: 'Manual',
    attendanceBonusAmount: 0,
    attendanceBonusMaxLateCount: 0,
    attendanceBonusRequireZeroAlpha: true,
    incentiveUnitRate: 0,
    incentiveTiers: DEFAULT_INCENTIVE_TIERS,
  },
  {
    entityName: 'FIFGROUP — Area Jawa Timur',
    cutoffMode: 'calendar',
    cutoffStartDay: 1,
    cutoffEndDay: 31,
    paydayDay: 30,
    paydayNextMonth: false,
    workingDaysPerMonth: 22,
    defaultBpjsSegment: 'PU Lengkap',
    defaultBpjsBearer: 'Karyawan & Perusahaan',
    jkkRiskRate: 0.0054,
    bpuJkkJkmFee: 16800,
    bpuFullFee: 36800,
    defaultWageBasis: 'Bulanan',
    defaultDailyRate: 0,
    dailyMealTransportRate: 0,
    defaultThrEligibility: 'Otomatis',
    thrPolicyFixedAmount: 0,
    incentiveScheme: 'Manual',
    attendanceBonusAmount: 0,
    attendanceBonusMaxLateCount: 0,
    attendanceBonusRequireZeroAlpha: true,
    incentiveUnitRate: 0,
    incentiveTiers: DEFAULT_INCENTIVE_TIERS,
  },
];

export const INITIAL_PAYROLL_TARIFFS: PayrollTariffConfig = {
  bpjsKesEmpRate: 0.01,
  bpjsKesCompRate: 0.04,
  bpjsKesWageCap: 12000000,
  bpjsJhtEmpRate: 0.02,
  bpjsJhtCompRate: 0.037,
  bpjsJpEmpRate: 0.01,
  bpjsJpCompRate: 0.02,
  bpjsJpWageCap: 10042300,
  bpjsJkkCompRate: 0.0024,
  bpjsJkmCompRate: 0.003,
  workingDaysPerMonth: 22,
  alphaDeductionMode: 'prorate-base',
  alphaFixedPerDay: 250000,
  lateDeductionPerMinute: 0,
  pph21Enabled: true,
  pph21Scheme: 'Gross',
  regionalTiers: INITIAL_REGIONAL_WAGE_TIERS,
  clientRules: INITIAL_CLIENT_PAYROLL_RULES,
};

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHORT_MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTH_TOKEN_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agt: 8,
  agu: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

export function formatPayrollPeriodLabel(period: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period.trim());
  if (!match) return period;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  return `${MONTH_NAMES_ID[monthIdx] ?? match[2]} ${year}`;
}

export function buildSlipUniqueKey(period: string, employeeId: string): string {
  return `${period.trim()}::${employeeId.trim()}`;
}

export function buildPayrollRunKey(period: string, entityScope?: string): string {
  const normalizedScope =
    !entityScope || entityScope.trim() === '' || entityScope.trim() === 'Semua'
      ? 'Semua'
      : entityScope.trim();
  return `${period.trim()}::${normalizedScope}`;
}

export function resolveClientPayrollRule(
  entityName: string,
  tariffs: PayrollTariffConfig
): ClientPayrollRule {
  const rules =
    tariffs.clientRules && tariffs.clientRules.length > 0
      ? tariffs.clientRules
      : INITIAL_CLIENT_PAYROLL_RULES;
  const normalizedTarget = entityName.trim().toLowerCase();
  const matched = rules.find(
    (rule) => rule.entityName.trim().toLowerCase() === normalizedTarget
  );
  if (matched) {
    return {
      defaultWageBasis: 'Bulanan',
      defaultDailyRate: 0,
      dailyMealTransportRate: 0,
      defaultThrEligibility: 'Otomatis',
      thrPolicyFixedAmount: 0,
      incentiveScheme: 'Manual',
      attendanceBonusAmount: 0,
      attendanceBonusMaxLateCount: 0,
      attendanceBonusRequireZeroAlpha: true,
      incentiveUnitRate: 0,
      incentiveTiers: DEFAULT_INCENTIVE_TIERS,
      ...matched,
    };
  }
  return {
    entityName: entityName || 'Semua Unit',
    cutoffMode: 'custom',
    cutoffStartDay: 21,
    cutoffEndDay: 20,
    paydayDay: 25,
    paydayNextMonth: false,
    workingDaysPerMonth: tariffs.workingDaysPerMonth || 22,
    defaultBpjsSegment: 'PU Lengkap',
    defaultBpjsBearer: 'Karyawan & Perusahaan',
    jkkRiskRate: tariffs.bpjsJkkCompRate || 0.0024,
    bpuJkkJkmFee: 16800,
    bpuFullFee: 36800,
    defaultWageBasis: 'Bulanan',
    defaultDailyRate: 0,
    dailyMealTransportRate: 0,
    defaultThrEligibility: 'Otomatis',
    thrPolicyFixedAmount: 0,
    incentiveScheme: 'Manual',
    attendanceBonusAmount: 0,
    attendanceBonusMaxLateCount: 0,
    attendanceBonusRequireZeroAlpha: true,
    incentiveUnitRate: 0,
    incentiveTiers: DEFAULT_INCENTIVE_TIERS,
  };
}

function pad2(n: number): string {
  return String(Math.max(1, Math.floor(n))).padStart(2, '0');
}

function daysInYearMonth(year: number, month1To12: number): number {
  return new Date(year, month1To12, 0).getDate();
}

function formatIsoToShortIndo(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const monthName = SHORT_MONTH_NAMES_ID[Number(m[2]) - 1] ?? m[2];
  return `${Number(m[3])} ${monthName} ${m[1]}`;
}

export function resolvePayrollCutoffWindow(
  period: string,
  rule: ClientPayrollRule
): PayrollCutoffWindow {
  const match = /^(\d{4})-(\d{2})$/.exec(period.trim());
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const month = match ? Number(match[2]) : now.getMonth() + 1;

  const currMonthDays = daysInYearMonth(year, month);
  let startYear = year;
  let startMonth = month;
  let startDay = 1;
  let endYear = year;
  let endMonth = month;
  let endDay = currMonthDays;

  if (rule.cutoffMode === 'custom') {
    const safeStart = Math.min(31, Math.max(1, Math.round(rule.cutoffStartDay || 21)));
    const safeEnd = Math.min(31, Math.max(1, Math.round(rule.cutoffEndDay || 20)));
    if (safeStart > safeEnd) {
      // Spans previous month -> current month (e.g. 21 Okt - 20 Nov or 26 Okt - 25 Nov)
      startMonth = month === 1 ? 12 : month - 1;
      startYear = month === 1 ? year - 1 : year;
      startDay = Math.min(safeStart, daysInYearMonth(startYear, startMonth));
      endDay = Math.min(safeEnd, currMonthDays);
    } else {
      startDay = Math.min(safeStart, currMonthDays);
      endDay = Math.min(safeEnd, currMonthDays);
    }
  }

  const startIso = `${startYear}-${pad2(startMonth)}-${pad2(startDay)}`;
  const endIso = `${endYear}-${pad2(endMonth)}-${pad2(endDay)}`;

  let paydayYear = year;
  let paydayMonth = month;
  if (rule.paydayNextMonth) {
    paydayMonth = month === 12 ? 1 : month + 1;
    paydayYear = month === 12 ? year + 1 : year;
  }
  const safePayday = Math.min(
    Math.max(1, Math.round(rule.paydayDay || 25)),
    daysInYearMonth(paydayYear, paydayMonth)
  );
  const paydayIso = `${paydayYear}-${pad2(paydayMonth)}-${pad2(safePayday)}`;

  const startShort = `${startDay} ${SHORT_MONTH_NAMES_ID[startMonth - 1] ?? startMonth}`;
  const endShort = formatIsoToShortIndo(endIso);
  const label = `${startShort} – ${endShort}`;
  const shortLabel =
    rule.cutoffMode === 'calendar'
      ? `Kalender (1–${currMonthDays} ${SHORT_MONTH_NAMES_ID[month - 1]})`
      : `Cut-Off ${rule.cutoffStartDay}–${rule.cutoffEndDay}`;

  return {
    period,
    startIso,
    endIso,
    label,
    shortLabel,
    paydayIso,
    paydayLabel: `Gajian ${formatIsoToShortIndo(paydayIso)}`,
    cutoffMode: rule.cutoffMode,
    workingDaysPerMonth: Math.max(1, Math.round(rule.workingDaysPerMonth || 22)),
  };
}

export function parseFlexibleLogDateIso(rawDate?: string): string | null {
  if (!rawDate) return null;
  const trimmed = rawDate.trim();
  if (!trimmed) return null;

  // ISO format YYYY-MM-DD (also matches start of range or ISO timestamp)
  const isoMatch = /(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // Indonesian / English date format e.g. "12 Nov 2026" or "05 Oktober 2026 – 06 Oktober 2026"
  const textMatch = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(trimmed);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthNum = MONTH_TOKEN_MAP[textMatch[2].toLowerCase()];
    const year = Number(textMatch[3]);
    if (monthNum && day >= 1 && day <= 31) {
      return `${year}-${pad2(monthNum)}-${pad2(day)}`;
    }
  }

  return null;
}

export function derivePtkpFromEmployee(emp: Pick<EmployeeRecord, 'maritalStatus' | 'familyMembers' | 'ptkpStatus'>): PtkpStatus {
  const explicit = emp.ptkpStatus as PtkpStatus | undefined;
  const validList: PtkpStatus[] = ['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3'];
  if (explicit && validList.includes(explicit)) {
    return explicit;
  }
  const childDependents = Math.min(
    3,
    (emp.familyMembers ?? []).filter((m) => m.relation === 'Anak').length
  );
  if (emp.maritalStatus === 'Kawin') {
    return `K/${childDependents}` as PtkpStatus;
  }
  return `TK/${childDependents}` as PtkpStatus;
}

// Indonesian PP No. 58/2023 TER (Tarif Efektif Rata-Rata) Table (Monthly)
const TER_A_BRACKETS: Array<[number, number]> = [
  [5400000, 0],
  [5650000, 0.0025],
  [5950000, 0.005],
  [6300000, 0.0075],
  [6750000, 0.01],
  [7500000, 0.0125],
  [8550000, 0.015],
  [9650000, 0.0175],
  [10050000, 0.02],
  [10350000, 0.0225],
  [10700000, 0.025],
  [11050000, 0.03],
  [11600000, 0.035],
  [12500000, 0.04],
  [13750000, 0.05],
  [15100000, 0.06],
  [16950000, 0.07],
  [19750000, 0.08],
  [24150000, 0.09],
  [26450000, 0.1],
  [28000000, 0.11],
  [30050000, 0.12],
  [32400000, 0.13],
  [35400000, 0.14],
  [39100000, 0.15],
  [43850000, 0.16],
  [47800000, 0.17],
  [51400000, 0.18],
  [56300000, 0.19],
  [62200000, 0.2],
  [68600000, 0.21],
  [77500000, 0.22],
  [89000000, 0.23],
  [103000000, 0.24],
  [125000000, 0.25],
];

const TER_B_BRACKETS: Array<[number, number]> = [
  [6200000, 0],
  [6500000, 0.0025],
  [6850000, 0.005],
  [7300000, 0.0075],
  [9200000, 0.01],
  [10750000, 0.015],
  [11250000, 0.02],
  [11600000, 0.025],
  [12600000, 0.03],
  [13600000, 0.04],
  [14950000, 0.05],
  [16400000, 0.06],
  [18450000, 0.07],
  [21850000, 0.08],
  [26000000, 0.09],
  [27700000, 0.1],
  [29350000, 0.11],
  [31450000, 0.12],
  [33950000, 0.13],
  [37100000, 0.14],
  [41100000, 0.15],
  [45800000, 0.16],
  [49500000, 0.17],
  [53800000, 0.18],
  [58500000, 0.19],
  [64000000, 0.2],
  [71000000, 0.21],
  [80000000, 0.22],
  [93000000, 0.23],
  [109000000, 0.24],
  [129000000, 0.25],
];

const TER_C_BRACKETS: Array<[number, number]> = [
  [6600000, 0],
  [6950000, 0.0025],
  [7350000, 0.005],
  [7800000, 0.0075],
  [8850000, 0.01],
  [9800000, 0.0125],
  [10950000, 0.015],
  [11200000, 0.0175],
  [12050000, 0.02],
  [12950000, 0.03],
  [14150000, 0.04],
  [15550000, 0.05],
  [17050000, 0.06],
  [19500000, 0.07],
  [22700000, 0.08],
  [26600000, 0.09],
  [28100000, 0.1],
  [30100000, 0.11],
  [32600000, 0.12],
  [35400000, 0.13],
  [38900000, 0.14],
  [43000000, 0.15],
  [47400000, 0.16],
  [51200000, 0.17],
  [55800000, 0.18],
  [60400000, 0.19],
  [66700000, 0.2],
  [74500000, 0.21],
  [83200000, 0.22],
  [95600000, 0.23],
  [110000000, 0.24],
  [134000000, 0.25],
];

export function resolveTerCategory(ptkpStatus: PtkpStatus): 'TER A' | 'TER B' | 'TER C' {
  if (ptkpStatus === 'TK/0' || ptkpStatus === 'TK/1' || ptkpStatus === 'K/0') {
    return 'TER A';
  }
  if (ptkpStatus === 'K/3') {
    return 'TER C';
  }
  return 'TER B';
}

export function calculateIndonesianPph21Ter(grossMonthly: number, ptkpStatus: PtkpStatus): {
  category: 'TER A' | 'TER B' | 'TER C';
  rate: number;
  taxAmount: number;
} {
  const safeGross = Math.max(0, Math.round(grossMonthly));
  const category = resolveTerCategory(ptkpStatus);
  const brackets =
    category === 'TER A'
      ? TER_A_BRACKETS
      : category === 'TER C'
        ? TER_C_BRACKETS
        : TER_B_BRACKETS;

  let matchedRate = 0.26;
  for (const [maxGross, rate] of brackets) {
    if (safeGross <= maxGross) {
      matchedRate = rate;
      break;
    }
  }
  return {
    category,
    rate: matchedRate,
    taxAmount: Math.round(safeGross * matchedRate),
  };
}

export function matchRegionalWageTier(
  emp: Pick<EmployeeRecord, 'regionalWageId' | 'placementArea' | 'placementName' | 'placementLocation'>,
  entity: EntityRecord | undefined,
  tiers: RegionalWageTier[]
): RegionalWageTier {
  if (emp.regionalWageId) {
    const explicit = tiers.find((t) => t.id === emp.regionalWageId);
    if (explicit) return explicit;
  }
  const placementObj = entity?.supportedPlacements?.find(
    (p) => p.name === emp.placementName || p.area === emp.placementArea
  );
  if (placementObj?.regionalWageId) {
    const byPlacementId = tiers.find((t) => t.id === placementObj.regionalWageId);
    if (byPlacementId) return byPlacementId;
  }

  const haystack = [
    emp.placementArea ?? '',
    emp.placementName ?? '',
    emp.placementLocation ?? '',
    entity?.city ?? '',
  ]
    .join(' ')
    .toLowerCase();

  for (const tier of tiers) {
    if (tier.isCustom) continue;
    if (tier.areaKeywords.some((kw) => haystack.includes(kw.toLowerCase()))) {
      return tier;
    }
  }

  return tiers[0] ?? INITIAL_REGIONAL_WAGE_TIERS[0];
}

/**
 * 4-Level Base Salary Hierarchy (Single Source of Truth):
 * 1. Override Kontrak Individu (salaryOverrideManual or salaryMonthly differs from position/default)
 * 2. Rate Card Klien & Posisi (supportedPositions.baseSalary)
 * 3. UMR Wilayah Penempatan (regionalTier.umrMonthly)
 * 4. Default Base Klien (entity.defaultBaseSalary)
 */
export function resolveEmployeeBaseSalary(
  emp: EmployeeRecord,
  entities: EntityRecord[],
  regionalTiers: RegionalWageTier[]
): BaseSalaryResolution {
  const entity = entities.find((e) => e.name === emp.entityName);
  const tier = matchRegionalWageTier(emp, entity, regionalTiers);
  const posMatch = entity?.supportedPositions?.find(
    (p) => p.title.toLowerCase() === emp.position.toLowerCase()
  );
  const umrRef = tier.isCustom ? 0 : tier.umrMonthly;

  let resolvedSalary = 0;
  let sourceTag: BaseSalarySourceTag = 'Default Base Klien';

  const empSalary = typeof emp.salaryMonthly === 'number' && emp.salaryMonthly > 0 ? emp.salaryMonthly : 0;

  if (emp.salaryOverrideManual && empSalary > 0) {
    resolvedSalary = empSalary;
    sourceTag = 'Override Kontrak Individu';
  } else if (empSalary > 0 && posMatch && empSalary !== posMatch.baseSalary) {
    resolvedSalary = empSalary;
    sourceTag = 'Override Kontrak Individu';
  } else if (posMatch && posMatch.baseSalary > 0) {
    resolvedSalary = posMatch.baseSalary;
    sourceTag = 'Rate Card Klien & Posisi';
  } else if (empSalary > 0) {
    resolvedSalary = empSalary;
    sourceTag = 'Override Kontrak Individu';
  } else if (umrRef > 0) {
    resolvedSalary = umrRef;
    sourceTag = 'UMR Wilayah Penempatan';
  } else {
    resolvedSalary = entity?.defaultBaseSalary ?? 5000000;
    sourceTag = 'Default Base Klien';
  }

  const belowUmrWarning = umrRef > 0 && resolvedSalary < umrRef && !tier.isCustom;

  return {
    baseSalary: Math.round(resolvedSalary),
    sourceTag,
    regionName: tier.name,
    umrReference: umrRef,
    belowUmrWarning,
  };
}

export function calculatePkwtTenureMonths(joinDate: string, contractEndDate: string): number {
  const start = new Date(`${joinDate}T00:00:00`);
  const end = new Date(`${contractEndDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }
  const yearDiff = end.getFullYear() - start.getFullYear();
  const monthDiff = end.getMonth() - start.getMonth();
  const dayAdjust = end.getDate() + 1 >= start.getDate() ? 0 : -1;
  const total = yearDiff * 12 + monthDiff + dayAdjust;
  return Math.max(1, total);
}

/**
 * PP No. 35 Tahun 2021 PKWT End-of-Contract Compensation:
 * (Masa Kerja dalam bulan / 12) * (Gaji Pokok + Tunjangan Tetap)
 */
export function calculatePkwtCompensationAmount(
  emp: Pick<EmployeeRecord, 'contractType' | 'joinDate' | 'contractEndDate'>,
  baseSalary: number,
  fixedAllowance = 0
): {
  eligible: boolean;
  tenureMonths: number;
  amount: number;
} {
  if (emp.contractType !== 'PKWT') {
    return { eligible: false, tenureMonths: 0, amount: 0 };
  }
  const tenureMonths = calculatePkwtTenureMonths(emp.joinDate, emp.contractEndDate);
  if (tenureMonths < 1) {
    return { eligible: false, tenureMonths: 0, amount: 0 };
  }
  const amount = Math.round((tenureMonths / 12) * (baseSalary + fixedAllowance));
  return { eligible: true, tenureMonths, amount };
}

function isDateWithinCutoffWindow(
  rawDate: string | undefined,
  cutoffWindow?: PayrollCutoffWindow
): boolean {
  if (!cutoffWindow) return true;
  const parsedIso = parseFlexibleLogDateIso(rawDate);
  if (!parsedIso) return true; // Keep synthetic/un-dated records compatible
  return parsedIso >= cutoffWindow.startIso && parsedIso <= cutoffWindow.endIso;
}

export function summarizeEmployeeAttendanceForPayroll(
  emp: EmployeeRecord,
  attendanceLogs: AttendanceLogRecord[],
  leaveAbsences: LeaveAbsenceRecord[],
  cutoffWindow?: PayrollCutoffWindow
): { alphaDays: number; lateMinutes: number; presentDays: number; lateCount: number } {
  const alphaFromLeaves = leaveAbsences
    .filter(
      (l) =>
        l.employeeCode === emp.employeeCode &&
        (l.status === 'Alpha' || l.type === 'Alpha / Tanpa Keterangan') &&
        isDateWithinCutoffWindow(l.startDate || l.dateRange, cutoffWindow)
    )
    .reduce((sum, l) => sum + Math.max(1, l.daysCount || 1), 0);

  const logsInWindow = attendanceLogs.filter(
    (log) =>
      log.employeeCode === emp.employeeCode &&
      isDateWithinCutoffWindow(log.dateLabel, cutoffWindow)
  );

  const alphaFromLogs = logsInWindow.filter((log) => log.status === 'Alpha').length;
  const presentDays = logsInWindow.filter(
    (log) => log.status === 'Hadir' || log.status === 'Telat'
  ).length;
  const lateCount = logsInWindow.filter(
    (log) => log.status === 'Telat' || (log.lateMinutes || 0) > 0
  ).length;

  const lateMinutes = logsInWindow.reduce((sum, log) => sum + Math.max(0, log.lateMinutes || 0), 0);

  return {
    alphaDays: Math.max(alphaFromLeaves, alphaFromLogs),
    lateMinutes,
    presentDays,
    lateCount,
  };
}

function countWeekdaysInIsoRange(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00`);
  const e = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  let count = 0;
  const cursor = new Date(s);
  while (cursor <= e) {
    const day = cursor.getDay();
    if (day >= 1 && day <= 5) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

export function calculateJoinProrataRatio(params: {
  cutoffStartIso: string;
  cutoffEndIso: string;
  joinDate: string | undefined;
  fullBaseSalary: number;
}): {
  isJoinProrated: boolean;
  activeDays: number;
  totalDays: number;
  proratedBaseSalary: number;
} {
  const { cutoffStartIso, cutoffEndIso, joinDate, fullBaseSalary } = params;
  const safeBase = Math.max(0, Math.round(fullBaseSalary));
  const cleanJoin = joinDate?.trim() ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanJoin)) {
    return { isJoinProrated: false, activeDays: 0, totalDays: 0, proratedBaseSalary: safeBase };
  }
  if (!(cleanJoin > cutoffStartIso && cleanJoin <= cutoffEndIso)) {
    return { isJoinProrated: false, activeDays: 0, totalDays: 0, proratedBaseSalary: safeBase };
  }
  const totalDays = Math.max(1, countWeekdaysInIsoRange(cutoffStartIso, cutoffEndIso));
  const activeDays = Math.max(1, Math.min(totalDays, countWeekdaysInIsoRange(cleanJoin, cutoffEndIso)));
  if (activeDays >= totalDays) {
    return { isJoinProrated: false, activeDays: totalDays, totalDays, proratedBaseSalary: safeBase };
  }
  return {
    isJoinProrated: true,
    activeDays,
    totalDays,
    proratedBaseSalary: Math.round(safeBase * (activeDays / totalDays)),
  };
}

/**
 * Official PP No. 35 Tahun 2021 Overtime Calculator:
 * Hourly rate = 1/173 * Monthly Wage.
 * Workday: 1st hr = 1.5x, next hrs = 2x.
 * Holiday: 1-8 hrs = 2x, 9th hr = 3x, 10+ hrs = 4x.
 */
export function calculateOvertimePayPp35(
  monthlyWage: number,
  workdayHours = 0,
  holidayHours = 0
): {
  hourlyRate: number;
  workdayHours: number;
  holidayHours: number;
  workdayMultiplierHours: number;
  holidayMultiplierHours: number;
  overtimePay: number;
} {
  const safeMonthly = Math.max(0, Math.round(monthlyWage));
  const hourlyRate = Math.round(safeMonthly / 173);
  const cleanWorkday = Math.max(0, Number(workdayHours) || 0);
  const cleanHoliday = Math.max(0, Number(holidayHours) || 0);

  const workdayFirst = Math.min(1, cleanWorkday);
  const workdayRest = Math.max(0, cleanWorkday - 1);
  const workdayMultiplierHours = workdayFirst * 1.5 + workdayRest * 2;

  const holidayTier1 = Math.min(8, cleanHoliday);
  const holidayTier2 = Math.max(0, Math.min(1, cleanHoliday - 8));
  const holidayTier3 = Math.max(0, cleanHoliday - 9);
  const holidayMultiplierHours = holidayTier1 * 2 + holidayTier2 * 3 + holidayTier3 * 4;

  const overtimePay = Math.round(
    (workdayMultiplierHours + holidayMultiplierHours) * hourlyRate
  );

  return {
    hourlyRate,
    workdayHours: cleanWorkday,
    holidayHours: cleanHoliday,
    workdayMultiplierHours,
    holidayMultiplierHours,
    overtimePay,
  };
}

export function calculateMonthsOfService(joinDate: string | undefined, refDateIso: string): number {
  const cleanJoin = joinDate?.trim() ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanJoin) || !/^\d{4}-\d{2}-\d{2}$/.test(refDateIso)) {
    return 0;
  }
  const start = new Date(`${cleanJoin}T00:00:00`);
  const end = new Date(`${refDateIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  // Add 1 day so Dec 1 -> Nov 30 counts as full 12 calendar months
  const endInc = new Date(end.getTime() + 86400000);
  const months =
    (endInc.getFullYear() - start.getFullYear()) * 12 +
    (endInc.getMonth() - start.getMonth()) +
    (endInc.getDate() >= start.getDate() ? 0 : -1);
  return Math.max(0, months);
}

/**
 * Permenaker No. 6 Tahun 2016 THR Calculator:
 * >= 12 months -> 1x monthly wage; 1-11 months -> (months/12) * monthly wage; < 1 month -> 0.
 * Respects 'Tidak Dapat' & 'Kebijakan Tetap' overrides.
 */
export function calculateThrAmount(params: {
  joinDate?: string;
  period: string;
  monthlyWageBase: number;
  eligibility: ThrEligibilityType;
  policyFixedAmount?: number;
}): {
  eligible: boolean;
  tenureMonths: number;
  amount: number;
  reason: string;
} {
  const { joinDate, period, monthlyWageBase, eligibility, policyFixedAmount = 0 } = params;
  const periodMatch = /^(\d{4})-(\d{2})$/.exec(period.trim());
  const now = new Date();
  const year = periodMatch ? Number(periodMatch[1]) : now.getFullYear();
  const month = periodMatch ? Number(periodMatch[2]) : now.getMonth() + 1;
  const refIso = `${year}-${pad2(month)}-${pad2(daysInYearMonth(year, month))}`;
  const tenureMonths = calculateMonthsOfService(joinDate, refIso);

  if (eligibility === 'Tidak Dapat') {
    return {
      eligible: false,
      tenureMonths,
      amount: 0,
      reason: 'Dikecualikan (Tidak Dapat THR)',
    };
  }
  if (eligibility === 'Kebijakan Tetap') {
    const fixed = Math.max(0, Math.round(policyFixedAmount));
    return {
      eligible: fixed > 0,
      tenureMonths,
      amount: fixed,
      reason: 'Nominal Kebijakan Klien',
    };
  }
  if (tenureMonths < 1) {
    return {
      eligible: false,
      tenureMonths,
      amount: 0,
      reason: 'Masa kerja < 1 bulan',
    };
  }
  const safeWage = Math.max(0, Math.round(monthlyWageBase));
  if (tenureMonths >= 12) {
    return {
      eligible: true,
      tenureMonths,
      amount: safeWage,
      reason: `THR Penuh (${tenureMonths} bln kerja)`,
    };
  }
  return {
    eligible: true,
    tenureMonths,
    amount: Math.round((tenureMonths / 12) * safeWage),
    reason: `THR Prorata ${tenureMonths}/12 bulan`,
  };
}

export function calculateIncentiveByScheme(params: {
  scheme: IncentiveSchemeType;
  manualAmount?: number;
  alphaDays: number;
  lateCount: number;
  attendanceBonusAmount?: number;
  attendanceBonusMaxLateCount?: number;
  attendanceBonusRequireZeroAlpha?: boolean;
  units?: number;
  unitRate?: number;
  achievementPct?: number;
  tiers?: IncentiveTierRule[];
}): number {
  const {
    scheme,
    manualAmount = 0,
    alphaDays,
    lateCount,
    attendanceBonusAmount = 0,
    attendanceBonusMaxLateCount = 0,
    attendanceBonusRequireZeroAlpha = true,
    units = 0,
    unitRate = 0,
    achievementPct = 0,
    tiers = DEFAULT_INCENTIVE_TIERS,
  } = params;

  if (scheme === 'Manual') {
    return Math.max(0, Math.round(manualAmount));
  }
  if (scheme === 'Kehadiran') {
    const alphaOk = !attendanceBonusRequireZeroAlpha || alphaDays === 0;
    const lateOk = lateCount <= Math.max(0, attendanceBonusMaxLateCount);
    return alphaOk && lateOk ? Math.max(0, Math.round(attendanceBonusAmount)) : 0;
  }
  if (scheme === 'Per Unit') {
    return Math.max(0, Math.round(Math.max(0, units) * Math.max(0, unitRate)));
  }
  // 'Tier Target'
  const sorted = [...tiers].sort((a, b) => b.minPct - a.minPct);
  const matched = sorted.find((t) => achievementPct >= t.minPct);
  return matched ? Math.max(0, Math.round(matched.bonus)) : 0;
}

export function detectPayrollBatchAnomalies(
  slips: PayrollSlipRecord[],
  previousSlips: PayrollSlipRecord[] = []
): PayrollAnomalyItem[] {
  const anomalies: PayrollAnomalyItem[] = [];

  // 1. Duplicate bank account across distinct employees
  const accountBuckets = new Map<string, PayrollSlipRecord[]>();
  for (const slip of slips) {
    const cleanAcc = (slip.bankAccountNumber || '').replace(/[^0-9]/g, '');
    if (cleanAcc.length >= 5) {
      const bucket = accountBuckets.get(cleanAcc) ?? [];
      bucket.push(slip);
      accountBuckets.set(cleanAcc, bucket);
    } else {
      anomalies.push({
        id: `anom-acc-missing-${slip.id}`,
        severity: 'warning',
        category: 'rekening-kosong',
        employeeId: slip.employeeId,
        employeeCode: slip.employeeCode,
        employeeName: slip.fullName,
        entityName: slip.entityName,
        title: 'Nomor Rekening Belum Lengkap',
        detail: `${slip.fullName} (${slip.employeeCode}) memiliki nomor rekening "${slip.bankAccountNumber || '-'}" (< 6 digit).`,
      });
    }
  }

  for (const [accNum, bucket] of accountBuckets.entries()) {
    const uniqueEmployees = new Set(bucket.map((s) => s.employeeId));
    if (uniqueEmployees.size > 1) {
      for (const s of bucket) {
        const peers = bucket
          .filter((p) => p.employeeId !== s.employeeId)
          .map((p) => p.employeeCode)
          .join(', ');
        anomalies.push({
          id: `anom-acc-dup-${s.id}`,
          severity: 'critical',
          category: 'rekening-ganda',
          employeeId: s.employeeId,
          employeeCode: s.employeeCode,
          employeeName: s.fullName,
          entityName: s.entityName,
          title: 'Rekening Bank Ganda Terdeteksi',
          detail: `No. rek ${accNum} (${s.bankName}) dipakai bersamaan oleh ${s.employeeCode} dan ${peers}.`,
        });
      }
    }
  }

  // 2. Per-slip financial checks
  for (const slip of slips) {
    if (slip.belowUmrWarning && slip.wageBasis !== 'Harian') {
      anomalies.push({
        id: `anom-umr-${slip.id}`,
        severity: 'warning',
        category: 'bawah-umr',
        employeeId: slip.employeeId,
        employeeCode: slip.employeeCode,
        employeeName: slip.fullName,
        entityName: slip.entityName,
        title: 'Gaji Pokok di Bawah UMR Wilayah',
        detail: `${slip.fullName}: ${formatRupiahDot(slip.baseSalary)} < acuan ${slip.regionName} (${formatRupiahDot(slip.umrReference)}).`,
      });
    }

    if (slip.wageBasis === 'Harian' && (slip.presentDaysCount ?? 0) === 0) {
      anomalies.push({
        id: `anom-harian-0-${slip.id}`,
        severity: 'warning',
        category: 'harian-nol-hadir',
        employeeId: slip.employeeId,
        employeeCode: slip.employeeCode,
        employeeName: slip.fullName,
        entityName: slip.entityName,
        title: 'Pekerja Harian Belum Ada Hari Hadir',
        detail: `${slip.fullName} (${slip.employeeCode}) berstatus Harian (PKHL) dengan 0 hari hadir di periode cut-off ini.`,
      });
    }

    if (slip.grossIncome > 0 && slip.totalDeductions > slip.grossIncome * 0.5) {
      const pct = Math.round((slip.totalDeductions / slip.grossIncome) * 100);
      anomalies.push({
        id: `anom-ded-${slip.id}`,
        severity: 'warning',
        category: 'potongan-ekstrem',
        employeeId: slip.employeeId,
        employeeCode: slip.employeeCode,
        employeeName: slip.fullName,
        entityName: slip.entityName,
        title: `Potongan Mencapai ${pct}% dari Bruto`,
        detail: `${slip.fullName}: potongan ${formatRupiahDot(slip.totalDeductions)} dari bruto ${formatRupiahDot(slip.grossIncome)}.`,
      });
    }

    const priorMatches = previousSlips
      .filter((p) => p.employeeId === slip.employeeId && p.period < slip.period && p.takeHomePay > 0)
      .sort((a, b) => b.period.localeCompare(a.period));
    const prev = priorMatches[0];
    if (prev && prev.takeHomePay > 0) {
      const normalizedCurrThp = Math.max(
        0,
        slip.takeHomePay - (slip.thrAmount ?? 0) - slip.pkwtCompensation
      );
      const normalizedPrevThp = Math.max(
        0,
        prev.takeHomePay - (prev.thrAmount ?? 0) - prev.pkwtCompensation
      );
      if (normalizedPrevThp > 0) {
        const deltaPct = Math.round(
          ((normalizedCurrThp - normalizedPrevThp) / normalizedPrevThp) * 100
        );
        if (Math.abs(deltaPct) >= 30) {
          const direction = deltaPct > 0 ? `Naik +${deltaPct}%` : `Turun ${deltaPct}%`;
          anomalies.push({
            id: `anom-var-${slip.id}`,
            severity: 'warning',
            category: 'selisih-thp',
            employeeId: slip.employeeId,
            employeeCode: slip.employeeCode,
            employeeName: slip.fullName,
            entityName: slip.entityName,
            title: `Lonjakan / Penurunan THP (${direction})`,
            detail: `${slip.fullName}: THP reguler ${formatRupiahDot(normalizedPrevThp)} (${prev.periodLabel}) → ${formatRupiahDot(normalizedCurrThp)}.`,
          });
        }
      }
    }
  }

  return anomalies;
}

export interface ResignProrataResult {
  fullBaseSalary: number;
  proratedBaseSalary: number;
  activeDays: number;
  totalDays: number;
  ratio: number;
  isInResignMonth: boolean;
  isProrated: boolean;
}

function countWeekdaysInMonth(year: number, month1To12: number, upToDay?: number): number {
  const daysInMonth = new Date(year, month1To12, 0).getDate();
  const limit = upToDay ? Math.min(daysInMonth, Math.max(1, upToDay)) : daysInMonth;
  let count = 0;
  for (let d = 1; d <= limit; d++) {
    const dayOfWeek = new Date(year, month1To12 - 1, d).getDay();
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      count += 1;
    }
  }
  return count;
}

/**
 * Calculates prorated base salary for Resign employees using working weekdays (Senin–Jumat)
 * up to resignDate in the resign month.
 */
export function calculateResignProrataRatio(
  period: string,
  resignDate: string | undefined,
  fullBaseSalary: number,
  workingDaysPerMonth = 22
): ResignProrataResult {
  const safeBase = Math.max(0, Math.round(fullBaseSalary));
  const cleanDate = resignDate?.trim() ?? '';
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanDate);
  const periodMatch = /^(\d{4})-(\d{2})$/.exec(period.trim());

  if (!dateMatch) {
    const fallbackTotal = Math.max(1, Math.round(workingDaysPerMonth));
    return {
      fullBaseSalary: safeBase,
      proratedBaseSalary: safeBase,
      activeDays: fallbackTotal,
      totalDays: fallbackTotal,
      ratio: 1,
      isInResignMonth: false,
      isProrated: false,
    };
  }

  const rYear = Number(dateMatch[1]);
  const rMonth = Number(dateMatch[2]);
  const rDay = Number(dateMatch[3]);
  const isInResignMonth = Boolean(
    periodMatch && Number(periodMatch[1]) === rYear && Number(periodMatch[2]) === rMonth
  );

  const totalWeekdays = Math.max(1, countWeekdaysInMonth(rYear, rMonth));
  const workedWeekdays = Math.max(1, countWeekdaysInMonth(rYear, rMonth, rDay));
  const activeDays = Math.min(totalWeekdays, workedWeekdays);
  const ratio = Math.min(1, activeDays / totalWeekdays);

  return {
    fullBaseSalary: safeBase,
    proratedBaseSalary: Math.round(safeBase * ratio),
    activeDays,
    totalDays: totalWeekdays,
    ratio,
    isInResignMonth,
    isProrated: activeDays < totalWeekdays,
  };
}

export function isEmployeeEligibleForPayrollRun(
  emp: Pick<EmployeeRecord, 'id' | 'status' | 'resignDate'>,
  period: string,
  settledResignEmployeeIds: string[] = []
): boolean {
  if (emp.status === 'Nonaktif') return false;
  if (emp.status === 'Aktif' || emp.status === 'Probation') return true;
  if (emp.status === 'Resign') {
    if (settledResignEmployeeIds.includes(emp.id)) return false;
    return Boolean(emp.resignDate?.trim().startsWith(period.trim()));
  }
  return false;
}

export interface PayrollHeadcountResignRow {
  employee: EmployeeRecord;
  isInPeriod: boolean;
  isSettled: boolean;
  hasSlipInPeriod: boolean;
  prorata: ResignProrataResult;
}

export interface PayrollHeadcountSummary {
  totalScoped: number;
  activeRegularCount: number;
  activeCount: number;
  probationCount: number;
  resignTotalCount: number;
  resignInPeriodCount: number;
  resignPendingSettlementCount: number;
  resignSettledCount: number;
  nonaktifCount: number;
  totalPayableThisPeriod: number;
  calculatedSlipCount: number;
  uncalculatedEligibleCount: number;
  resignEmployees: PayrollHeadcountResignRow[];
  nonaktifEmployees: EmployeeRecord[];
}

export function computePayrollHeadcountSummary(params: {
  period: string;
  employees: EmployeeRecord[];
  entities: EntityRecord[];
  tariffs: PayrollTariffConfig;
  periodSlips: PayrollSlipRecord[];
  settledResignEmployeeIds?: string[];
}): PayrollHeadcountSummary {
  const {
    period,
    employees,
    entities,
    tariffs,
    periodSlips,
    settledResignEmployeeIds = [],
  } = params;

  const activeCount = employees.filter((e) => e.status === 'Aktif').length;
  const probationCount = employees.filter((e) => e.status === 'Probation').length;
  const activeRegularCount = activeCount + probationCount;

  const nonaktifEmployees = employees.filter((e) => e.status === 'Nonaktif');
  const resignRaw = employees.filter((e) => e.status === 'Resign');
  const slipEmpIdSet = new Set(periodSlips.map((s) => s.employeeId));

  const resignEmployees: PayrollHeadcountResignRow[] = resignRaw.map((emp) => {
    const baseInfo = resolveEmployeeBaseSalary(emp, entities, tariffs.regionalTiers);
    const prorata = calculateResignProrataRatio(
      period,
      emp.resignDate,
      baseInfo.baseSalary,
      tariffs.workingDaysPerMonth
    );
    const hasSlipInPeriod = slipEmpIdSet.has(emp.id);
    const slipInPeriod = periodSlips.find((s) => s.employeeId === emp.id);
    const isSettled =
      settledResignEmployeeIds.includes(emp.id) || slipInPeriod?.status === 'Disetujui';
    return {
      employee: emp,
      isInPeriod: Boolean(emp.resignDate?.trim().startsWith(period.trim())),
      isSettled,
      hasSlipInPeriod,
      prorata,
    };
  });

  const resignInPeriodCount = resignEmployees.filter((r) => r.isInPeriod).length;
  const resignSettledCount = resignEmployees.filter((r) => r.isSettled).length;
  const resignPendingSettlementCount = resignEmployees.filter((r) => !r.isSettled).length;

  const eligibleRoutineIds = employees
    .filter((e) => isEmployeeEligibleForPayrollRun(e, period, settledResignEmployeeIds))
    .map((e) => e.id);
  const unionPayableSet = new Set<string>([
    ...eligibleRoutineIds,
    ...periodSlips.map((s) => s.employeeId),
  ]);
  const totalPayableThisPeriod = unionPayableSet.size;
  const calculatedSlipCount = periodSlips.length;
  const uncalculatedEligibleCount = eligibleRoutineIds.filter((id) => !slipEmpIdSet.has(id)).length;

  return {
    totalScoped: employees.length,
    activeRegularCount,
    activeCount,
    probationCount,
    resignTotalCount: resignEmployees.length,
    resignInPeriodCount,
    resignPendingSettlementCount,
    resignSettledCount,
    nonaktifCount: nonaktifEmployees.length,
    totalPayableThisPeriod,
    calculatedSlipCount,
    uncalculatedEligibleCount,
    resignEmployees,
    nonaktifEmployees,
  };
}

export function computePayrollSlip(params: {
  period: string;
  employee: EmployeeRecord;
  entities: EntityRecord[];
  tariffs: PayrollTariffConfig;
  attendanceLogs: AttendanceLogRecord[];
  leaveAbsences: LeaveAbsenceRecord[];
  edits?: PayrollSlipEditableInput;
  calculationSource?: PayrollCalculationSource;
  sourceFileName?: string;
  excelBaseMismatchWarning?: string;
  pkwtContractClaimedNumber?: string;
  includeThr?: boolean;
  autoIncludeDuePkwtComp?: boolean;
  claimedPkwtNumbers?: string[];
  status?: PayrollRunStatus;
  overrides?: {
    bpjsKesEmployee?: number;
    bpjsTkEmployee?: number;
    pph21Employee?: number;
  };
}): PayrollSlipRecord {
  const {
    period,
    employee,
    entities,
    tariffs,
    attendanceLogs,
    leaveAbsences,
    edits = {},
    calculationSource = 'Dihitung Aplikasi',
    sourceFileName,
    excelBaseMismatchWarning,
    pkwtContractClaimedNumber,
    includeThr = false,
    autoIncludeDuePkwtComp = false,
    claimedPkwtNumbers = [],
    status = 'Draft',
    overrides,
  } = params;

  const clientRule = resolveClientPayrollRule(employee.entityName, tariffs);
  const cutoffWindow = resolvePayrollCutoffWindow(period, clientRule);
  const effectiveWorkingDays = Math.max(
    1,
    clientRule.workingDaysPerMonth || tariffs.workingDaysPerMonth || 22
  );

  // Attendance summary within client cut-off date window
  const attSummary = summarizeEmployeeAttendanceForPayroll(
    employee,
    attendanceLogs,
    leaveAbsences,
    cutoffWindow
  );

  const baseInfo = resolveEmployeeBaseSalary(employee, entities, tariffs.regionalTiers);
  const wageBasis: WageBasisType =
    edits.wageBasisOverride ?? employee.wageBasis ?? clientRule.defaultWageBasis ?? 'Bulanan';
  const dailyRate = Math.max(
    0,
    Math.round(
      typeof edits.dailyRateOverride === 'number'
        ? edits.dailyRateOverride
        : typeof employee.dailyRate === 'number' && employee.dailyRate > 0
          ? employee.dailyRate
          : clientRule.defaultDailyRate && clientRule.defaultDailyRate > 0
            ? clientRule.defaultDailyRate
            : Math.round(baseInfo.baseSalary / effectiveWorkingDays)
    )
  );

  const alphaDaysCount =
    typeof edits.alphaDaysOverride === 'number'
      ? Math.max(0, Math.round(edits.alphaDaysOverride))
      : attSummary.alphaDays;
  const lateMinutesCount =
    typeof edits.lateMinutesOverride === 'number'
      ? Math.max(0, Math.round(edits.lateMinutesOverride))
      : attSummary.lateMinutes;
  const presentDaysCount =
    typeof edits.presentDaysOverride === 'number'
      ? Math.max(0, Math.round(edits.presentDaysOverride))
      : wageBasis === 'Harian'
        ? attSummary.presentDays
        : Math.max(attSummary.presentDays, Math.max(0, effectiveWorkingDays - alphaDaysCount));

  const isResign = employee.status === 'Resign';
  const prorata = calculateResignProrataRatio(
    period,
    employee.resignDate,
    baseInfo.baseSalary,
    effectiveWorkingDays
  );
  const joinProrata =
    !isResign && wageBasis === 'Bulanan'
      ? calculateJoinProrataRatio({
          cutoffStartIso: cutoffWindow.startIso,
          cutoffEndIso: cutoffWindow.endIso,
          joinDate: employee.joinDate,
          fullBaseSalary: baseInfo.baseSalary,
        })
      : { isJoinProrated: false, activeDays: 0, totalDays: 0, proratedBaseSalary: baseInfo.baseSalary };

  let baseSalary = baseInfo.baseSalary;
  let prorataActiveDays: number | undefined;
  let prorataTotalDays: number | undefined;
  let joinProrated = false;

  if (wageBasis === 'Harian') {
    if (typeof edits.baseSalaryOverride === 'number' && edits.baseSalaryOverride >= 0) {
      baseSalary = Math.round(edits.baseSalaryOverride);
    } else {
      baseSalary = presentDaysCount * dailyRate;
    }
  } else if (isResign) {
    prorataTotalDays = prorata.totalDays;
    if (typeof edits.prorataDaysOverride === 'number' && edits.prorataDaysOverride >= 0) {
      prorataActiveDays = Math.min(prorata.totalDays, Math.round(edits.prorataDaysOverride));
      baseSalary = Math.round(
        baseInfo.baseSalary * (prorataActiveDays / Math.max(1, prorata.totalDays))
      );
    } else if (typeof edits.baseSalaryOverride === 'number' && edits.baseSalaryOverride >= 0) {
      baseSalary = Math.round(edits.baseSalaryOverride);
      prorataActiveDays = prorata.activeDays;
    } else {
      baseSalary = prorata.proratedBaseSalary;
      prorataActiveDays = prorata.activeDays;
    }
  } else if (typeof edits.baseSalaryOverride === 'number' && edits.baseSalaryOverride >= 0) {
    baseSalary = Math.round(edits.baseSalaryOverride);
  } else if (joinProrata.isJoinProrated) {
    joinProrated = true;
    prorataActiveDays = joinProrata.activeDays;
    prorataTotalDays = joinProrata.totalDays;
    baseSalary = joinProrata.proratedBaseSalary;
  }

  const settlementType: PayrollSettlementType = isResign
    ? 'Final Settlement (Resign)'
    : 'Reguler';

  const effectiveSourceTag: BaseSalarySourceTag =
    typeof edits.baseSalaryOverride === 'number' &&
    edits.baseSalaryOverride !==
      (wageBasis === 'Harian'
        ? presentDaysCount * dailyRate
        : isResign
          ? prorata.proratedBaseSalary
          : joinProrata.isJoinProrated
            ? joinProrata.proratedBaseSalary
            : baseInfo.baseSalary)
      ? 'Override Kontrak Individu'
      : baseInfo.sourceTag;

  const effectiveBelowUmr =
    wageBasis !== 'Harian' &&
    baseInfo.umrReference > 0 &&
    (isResign || joinProrated ? baseInfo.baseSalary < baseInfo.umrReference : baseSalary < baseInfo.umrReference);

  const fixedAllowance = Math.max(0, Math.round(edits.fixedAllowance ?? 0));
  const variableAllowance = Math.max(0, Math.round(edits.variableAllowance ?? 0));
  const dailyMealRate = Math.max(0, Math.round(clientRule.dailyMealTransportRate ?? 0));
  const attendanceAllowance =
    typeof edits.attendanceAllowanceOverride === 'number'
      ? Math.max(0, Math.round(edits.attendanceAllowanceOverride))
      : dailyMealRate > 0
        ? presentDaysCount * dailyMealRate
        : 0;

  // PP 35/2021 1/173 Overtime
  const overtimeMonthlyBasis =
    wageBasis === 'Harian'
      ? dailyRate * effectiveWorkingDays + fixedAllowance
      : baseInfo.baseSalary + fixedAllowance;
  const overtimeWorkdayHours = Math.max(0, Number(edits.overtimeWorkdayHours) || 0);
  const overtimeHolidayHours = Math.max(0, Number(edits.overtimeHolidayHours) || 0);
  const otCalc = calculateOvertimePayPp35(
    overtimeMonthlyBasis,
    overtimeWorkdayHours,
    overtimeHolidayHours
  );
  const overtimePay =
    typeof edits.overtimePay === 'number'
      ? Math.max(0, Math.round(edits.overtimePay))
      : otCalc.overtimePay;

  // 4-Scheme Automated Incentive Engine
  const incentiveScheme: IncentiveSchemeType =
    edits.incentiveSchemeOverride ?? clientRule.incentiveScheme ?? 'Manual';
  const incentiveUnits = Math.max(0, Number(edits.incentiveUnits) || 0);
  const incentiveAchievementPct = Math.max(0, Number(edits.incentiveAchievementPct) || 0);
  const effectiveAttendanceDaysOk =
    wageBasis === 'Harian' ? presentDaysCount > 0 : true;
  const computedSchemeIncentive =
    incentiveScheme === 'Kehadiran' && !effectiveAttendanceDaysOk
      ? 0
      : calculateIncentiveByScheme({
          scheme: incentiveScheme,
          manualAmount: edits.incentiveBonus ?? 0,
          alphaDays: alphaDaysCount,
          lateCount: attSummary.lateCount,
          attendanceBonusAmount: clientRule.attendanceBonusAmount ?? 0,
          attendanceBonusMaxLateCount: clientRule.attendanceBonusMaxLateCount ?? 0,
          attendanceBonusRequireZeroAlpha: clientRule.attendanceBonusRequireZeroAlpha ?? true,
          units: incentiveUnits,
          unitRate: clientRule.incentiveUnitRate ?? 0,
          achievementPct: incentiveAchievementPct,
          tiers: clientRule.incentiveTiers ?? DEFAULT_INCENTIVE_TIERS,
        });
  const incentiveBonus =
    incentiveScheme === 'Manual'
      ? Math.max(0, Math.round(edits.incentiveBonus ?? 0))
      : typeof edits.incentiveBonus === 'number' &&
          edits.incentiveBonus > 0 &&
          edits.incentiveUnits === undefined &&
          edits.incentiveAchievementPct === undefined
        ? Math.max(0, Math.round(edits.incentiveBonus))
        : computedSchemeIncentive;

  // THR Calculator (Permenaker 6/2016)
  const thrEligibility: ThrEligibilityType =
    edits.thrEligibilityOverride ??
    employee.thrEligibility ??
    clientRule.defaultThrEligibility ??
    'Otomatis';
  const effectiveIncludeThr = Boolean(
    edits.includeThrOverride ??
      includeThr ??
      (typeof edits.thrAmountOverride === 'number' && edits.thrAmountOverride > 0)
  );
  const thrWageBasis =
    (wageBasis === 'Harian' ? dailyRate * effectiveWorkingDays : baseInfo.baseSalary) +
    fixedAllowance;
  const thrCalc = calculateThrAmount({
    joinDate: employee.joinDate,
    period,
    monthlyWageBase: thrWageBasis,
    eligibility: thrEligibility,
    policyFixedAmount: employee.thrFixedAmount ?? clientRule.thrPolicyFixedAmount ?? 0,
  });
  const thrAmount =
    typeof edits.thrAmountOverride === 'number'
      ? Math.max(0, Math.round(edits.thrAmountOverride))
      : effectiveIncludeThr
        ? thrCalc.amount
        : 0;

  // Automatic PP 35/2021 End-of-Contract PKWT Compensation when contract ends in cut-off window
  const contractEndsInCutoff =
    wageBasis !== 'Harian' &&
    employee.contractType === 'PKWT' &&
    Boolean(employee.contractEndDate) &&
    employee.contractEndDate >= cutoffWindow.startIso &&
    employee.contractEndDate <= cutoffWindow.endIso &&
    !claimedPkwtNumbers.includes(employee.contractNumber);
  const autoPkwtCalc =
    autoIncludeDuePkwtComp && contractEndsInCutoff && edits.pkwtCompensation === undefined
      ? calculatePkwtCompensationAmount(employee, baseInfo.baseSalary, fixedAllowance)
      : { eligible: false, tenureMonths: 0, amount: 0 };
  const autoPkwtCompTriggered = Boolean(autoPkwtCalc.eligible && autoPkwtCalc.amount > 0);
  const pkwtCompensation = Math.max(
    0,
    Math.round(
      typeof edits.pkwtCompensation === 'number'
        ? edits.pkwtCompensation
        : autoPkwtCompTriggered
          ? autoPkwtCalc.amount
          : 0
    )
  );
  const resolvedPkwtClaimedNumber =
    pkwtContractClaimedNumber ?? (autoPkwtCompTriggered ? employee.contractNumber : undefined);

  const otherCompensation = Math.max(0, Math.round(edits.otherCompensation ?? 0));

  const grossIncome =
    baseSalary +
    fixedAllowance +
    variableAllowance +
    attendanceAllowance +
    overtimePay +
    incentiveBonus +
    thrAmount +
    pkwtCompensation +
    otherCompensation;

  // BPJS Segmentation (PU Lengkap / PU Tanpa JP / BPU JKK+JKM / BPU JKK+JKM+JHT / Non-BPJS)
  const defaultSegmentForBasis: BpjsSegmentType =
    wageBasis === 'Harian' && clientRule.defaultBpjsSegment === 'PU Lengkap'
      ? 'BPU JKK + JKM'
      : clientRule.defaultBpjsSegment ?? 'PU Lengkap';
  const bpjsSegment: BpjsSegmentType =
    edits.bpjsSegmentOverride ?? employee.bpjsSegment ?? defaultSegmentForBasis;
  const bpjsContributionBearer: BpjsContributionBearer =
    edits.bpjsBearerOverride ??
    employee.bpjsContributionBearer ??
    clientRule.defaultBpjsBearer ??
    'Karyawan & Perusahaan';
  const jkkRiskRate = clientRule.jkkRiskRate ?? tariffs.bpjsJkkCompRate ?? 0.0024;

  const bpjsKesBase = Math.min(baseSalary + fixedAllowance, tariffs.bpjsKesWageCap);
  const bpjsTkBase = baseSalary + fixedAllowance;
  const bpjsJpBase = Math.min(baseSalary + fixedAllowance, tariffs.bpjsJpWageCap);

  let bpjsKesEmployee = 0;
  let bpjsTkJhtEmployee = 0;
  let bpjsTkJpEmployee = 0;
  let bpjsBpuEmployee = 0;

  let bpjsKesCompany = 0;
  let bpjsTkJhtCompany = 0;
  let bpjsTkJpCompany = 0;
  let bpjsTkJkkCompany = 0;
  let bpjsTkJkmCompany = 0;
  let bpjsBpuCompany = 0;

  if (bpjsSegment === 'PU Lengkap' || bpjsSegment === 'PU Tanpa JP') {
    const includeJp = bpjsSegment === 'PU Lengkap';
    const rawKesEmp =
      typeof overrides?.bpjsKesEmployee === 'number'
        ? Math.max(0, Math.round(overrides.bpjsKesEmployee))
        : Math.round(bpjsKesBase * tariffs.bpjsKesEmpRate);
    const rawJhtEmp =
      typeof overrides?.bpjsTkEmployee === 'number'
        ? Math.max(0, Math.round(overrides.bpjsTkEmployee))
        : Math.round(bpjsTkBase * tariffs.bpjsJhtEmpRate);
    const rawJpEmp =
      typeof overrides?.bpjsTkEmployee === 'number'
        ? 0
        : includeJp
          ? Math.round(bpjsJpBase * tariffs.bpjsJpEmpRate)
          : 0;

    const rawKesComp = Math.round(bpjsKesBase * tariffs.bpjsKesCompRate);
    const rawJhtComp = Math.round(bpjsTkBase * tariffs.bpjsJhtCompRate);
    const rawJpComp = includeJp ? Math.round(bpjsJpBase * tariffs.bpjsJpCompRate) : 0;
    const rawJkkComp = Math.round(bpjsTkBase * jkkRiskRate);
    const rawJkmComp = Math.round(bpjsTkBase * tariffs.bpjsJkmCompRate);

    if (bpjsContributionBearer === 'Ditanggung Perusahaan') {
      bpjsKesEmployee = 0;
      bpjsTkJhtEmployee = 0;
      bpjsTkJpEmployee = 0;
      bpjsKesCompany = rawKesComp + rawKesEmp;
      bpjsTkJhtCompany = rawJhtComp + rawJhtEmp;
      bpjsTkJpCompany = rawJpComp + rawJpEmp;
      bpjsTkJkkCompany = rawJkkComp;
      bpjsTkJkmCompany = rawJkmComp;
    } else {
      bpjsKesEmployee = rawKesEmp;
      bpjsTkJhtEmployee = rawJhtEmp;
      bpjsTkJpEmployee = rawJpEmp;
      bpjsKesCompany = rawKesComp;
      bpjsTkJhtCompany = rawJhtComp;
      bpjsTkJpCompany = rawJpComp;
      bpjsTkJkkCompany = rawJkkComp;
      bpjsTkJkmCompany = rawJkmComp;
    }
  } else if (bpjsSegment === 'BPU JKK + JKM' || bpjsSegment === 'BPU JKK + JKM + JHT') {
    const defaultBpuFee =
      bpjsSegment === 'BPU JKK + JKM + JHT'
        ? clientRule.bpuFullFee || 36800
        : clientRule.bpuJkkJkmFee || 16800;
    const resolvedBpuFee = Math.max(
      0,
      Math.round(
        typeof edits.bpjsBpuFeeOverride === 'number'
          ? edits.bpjsBpuFeeOverride
          : typeof employee.bpjsBpuMonthlyFee === 'number'
            ? employee.bpjsBpuMonthlyFee
            : defaultBpuFee
      )
    );

    if (bpjsContributionBearer === 'Ditanggung Perusahaan') {
      bpjsBpuEmployee = 0;
      bpjsBpuCompany = resolvedBpuFee;
    } else {
      bpjsBpuEmployee = resolvedBpuFee;
      bpjsBpuCompany = 0;
    }
  }
  // 'Non-BPJS' keeps all BPJS employee & company contributions at 0

  // Alpha deduction only applies to Bulanan; Harian uses no-work-no-pay (presentDays * dailyRate)
  const perDayAlpha =
    tariffs.alphaDeductionMode === 'fixed'
      ? tariffs.alphaFixedPerDay
      : Math.round(baseSalary / Math.max(1, effectiveWorkingDays));
  const alphaDeduction = wageBasis === 'Harian' ? 0 : alphaDaysCount * perDayAlpha;

  const lateDeduction =
    tariffs.lateDeductionPerMinute > 0
      ? Math.round(lateMinutesCount * tariffs.lateDeductionPerMinute)
      : 0;

  const loanKasbonDeduction = Math.max(0, Math.round(edits.loanKasbonDeduction ?? 0));
  const otherDeduction = Math.max(0, Math.round(edits.otherDeduction ?? 0));

  const ptkpStatus = derivePtkpFromEmployee(employee);
  const rawPph21 =
    typeof overrides?.pph21Employee === 'number'
      ? Math.max(0, Math.round(overrides.pph21Employee))
      : tariffs.pph21Enabled
        ? calculateIndonesianPph21Ter(grossIncome, ptkpStatus).taxAmount
        : 0;

  const pph21Employee = tariffs.pph21Scheme === 'Gross' ? rawPph21 : 0;
  const pph21CompanySubsidy = tariffs.pph21Scheme === 'Nett (Ditanggung Perusahaan)' ? rawPph21 : 0;

  const totalDeductions =
    bpjsKesEmployee +
    bpjsTkJhtEmployee +
    bpjsTkJpEmployee +
    bpjsBpuEmployee +
    pph21Employee +
    alphaDeduction +
    lateDeduction +
    loanKasbonDeduction +
    otherDeduction;

  const takeHomePay = Math.max(0, grossIncome - totalDeductions);
  const totalCompanyCost =
    grossIncome +
    bpjsKesCompany +
    bpjsTkJhtCompany +
    bpjsTkJpCompany +
    bpjsTkJkkCompany +
    bpjsTkJkmCompany +
    bpjsBpuCompany +
    pph21CompanySubsidy;

  return {
    id: buildSlipUniqueKey(period, employee.id),
    period,
    periodLabel: formatPayrollPeriodLabel(period),
    employeeId: employee.id,
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    position: employee.position,
    department: employee.department,
    employmentType: employee.employmentType,
    entityName: employee.entityName,
    placementName: employee.placementName ?? '-',
    placementArea: employee.placementArea ?? '-',
    ptkpStatus,
    npwpNumber: employee.npwpNumber || '-',
    bpjsKesehatanNumber: employee.bpjsKesehatanNumber || '-',
    bpjsKetenagakerjaanNumber: employee.bpjsKetenagakerjaanNumber || '-',
    bankName: employee.bankName,
    bankAccountNumber: employee.bankAccountNumber,
    bankAccountHolder: employee.bankAccountHolder,
    calculationSource,
    sourceFileName,
    baseSalarySourceTag: effectiveSourceTag,
    regionName: baseInfo.regionName,
    umrReference: baseInfo.umrReference,
    belowUmrWarning: effectiveBelowUmr,
    excelBaseMismatchWarning,
    employeeStatusAtCalculation: employee.status,
    settlementType,
    resignDate: employee.resignDate,
    prorataActiveDays,
    prorataTotalDays,
    fullBaseSalary: baseInfo.baseSalary,
    wageBasis,
    dailyRate,
    presentDaysCount,
    lateCount: attSummary.lateCount,
    joinProrated,
    attendanceAllowance,
    thrEligibility,
    thrAmount,
    includeThr: effectiveIncludeThr,
    incentiveScheme,
    incentiveUnits,
    incentiveAchievementPct,
    overtimeWorkdayHours,
    overtimeHolidayHours,
    overtimeHourlyRate: otCalc.hourlyRate,
    autoPkwtCompTriggered,
    baseSalary,
    fixedAllowance,
    variableAllowance,
    overtimePay,
    incentiveBonus,
    pkwtCompensation,
    otherCompensation,
    grossIncome,
    bpjsKesEmployee,
    bpjsTkJhtEmployee,
    bpjsTkJpEmployee,
    bpjsBpuEmployee,
    pph21Employee,
    alphaDaysCount,
    alphaDeduction,
    lateMinutesCount,
    lateDeduction,
    loanKasbonDeduction,
    otherDeduction,
    totalDeductions,
    bpjsKesCompany,
    bpjsTkJhtCompany,
    bpjsTkJpCompany,
    bpjsTkJkkCompany,
    bpjsTkJkmCompany,
    bpjsBpuCompany,
    pph21CompanySubsidy,
    totalCompanyCost,
    cutoffStartIso: cutoffWindow.startIso,
    cutoffEndIso: cutoffWindow.endIso,
    cutoffLabel: cutoffWindow.label,
    paydayLabel: cutoffWindow.paydayLabel,
    bpjsSegment,
    bpjsContributionBearer,
    jkkRiskRate,
    takeHomePay,
    status,
    pkwtContractClaimedNumber: resolvedPkwtClaimedNumber,
    notes: edits.notes,
    updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
}

/**
 * Anti-Double Upsert:
 * Guarantees 1 slip per (period, employeeId). Existing locked ('Disetujui') slips are immutable.
 */
export function upsertPayrollSlipsIdempotent(
  existingSlips: PayrollSlipRecord[],
  incomingSlips: PayrollSlipRecord[]
): PayrollSlipRecord[] {
  const slipMap = new Map<string, PayrollSlipRecord>();
  for (const s of existingSlips) {
    slipMap.set(buildSlipUniqueKey(s.period, s.employeeId), s);
  }
  for (const inc of incomingSlips) {
    const key = buildSlipUniqueKey(inc.period, inc.employeeId);
    const prev = slipMap.get(key);
    if (prev && prev.status === 'Disetujui') {
      continue; // Immutable locked period slip
    }
    slipMap.set(key, { ...inc, id: key });
  }
  return Array.from(slipMap.values());
}

export function summarizePayrollPeriodRun(
  period: string,
  slips: PayrollSlipRecord[],
  prevRun?: PayrollPeriodRun,
  entityScope?: string
): PayrollPeriodRun {
  const normalizedScope =
    !entityScope || entityScope.trim() === '' || entityScope.trim() === 'Semua'
      ? prevRun?.entityScope || 'Semua'
      : entityScope.trim();
  const periodSlips = slips.filter(
    (s) => s.period === period && (normalizedScope === 'Semua' || s.entityName === normalizedScope)
  );
  const totalGross = periodSlips.reduce((sum, s) => sum + s.grossIncome, 0);
  const totalCompensation = periodSlips.reduce(
    (sum, s) => sum + (s.thrAmount ?? 0) + s.pkwtCompensation + s.otherCompensation,
    0
  );
  const totalBpjsEmployee = periodSlips.reduce(
    (sum, s) =>
      sum +
      s.bpjsKesEmployee +
      s.bpjsTkJhtEmployee +
      s.bpjsTkJpEmployee +
      (s.bpjsBpuEmployee ?? 0),
    0
  );
  const totalPph21 = periodSlips.reduce((sum, s) => sum + s.pph21Employee, 0);
  const totalDeductions = periodSlips.reduce((sum, s) => sum + s.totalDeductions, 0);
  const totalThp = periodSlips.reduce((sum, s) => sum + s.takeHomePay, 0);
  const totalCompanyCost = periodSlips.reduce((sum, s) => sum + s.totalCompanyCost, 0);

  const sources = Array.from(new Set(periodSlips.map((s) => s.calculationSource)));
  const uniqueCutoffs = Array.from(
    new Set(periodSlips.map((s) => s.cutoffLabel).filter(Boolean) as string[])
  );
  const status: PayrollRunStatus =
    prevRun?.status ?? (periodSlips[0]?.status ?? 'Draft');

  return {
    runKey: buildPayrollRunKey(period, normalizedScope),
    period,
    periodLabel: formatPayrollPeriodLabel(period),
    entityScope: normalizedScope,
    cutoffSummary:
      uniqueCutoffs.length === 1
        ? uniqueCutoffs[0]
        : uniqueCutoffs.length > 1
          ? `${uniqueCutoffs.length} Jadwal Cut-Off`
          : prevRun?.cutoffSummary,
    status,
    locked: status === 'Disetujui',
    submittedBy: prevRun?.submittedBy,
    submittedAt: prevRun?.submittedAt,
    approvedBy: prevRun?.approvedBy,
    approvedAt: prevRun?.approvedAt,
    rejectedReason: prevRun?.rejectedReason,
    approvalRequestId: prevRun?.approvalRequestId,
    totalEmployees: periodSlips.length,
    totalGross,
    totalCompensation,
    totalBpjsEmployee,
    totalPph21,
    totalDeductions,
    totalThp,
    totalCompanyCost,
    sourceSummary: sources.length > 0 ? sources.join(' + ') : 'Belum Dihitung',
  };
}

export function buildPayrollTemplateWorkbookBytes(params: {
  period: string;
  employees: EmployeeRecord[];
  entities: EntityRecord[];
  tariffs: PayrollTariffConfig;
  settledResignEmployeeIds?: string[];
}): Uint8Array {
  const { period, employees, entities, tariffs, settledResignEmployeeIds = [] } = params;
  const activeEmployees = employees.filter(
    (e) =>
      e.status === 'Aktif' ||
      e.status === 'Probation' ||
      (e.status === 'Resign' && !settledResignEmployeeIds.includes(e.id))
  );
  const rows = activeEmployees.map((emp) => {
    const rule = resolveClientPayrollRule(emp.entityName, tariffs);
    const baseInfo = resolveEmployeeBaseSalary(emp, entities, tariffs.regionalTiers);
    const wageBasis = emp.wageBasis ?? rule.defaultWageBasis ?? 'Bulanan';
    const prorata =
      emp.status === 'Resign'
        ? calculateResignProrataRatio(
            period,
            emp.resignDate,
            baseInfo.baseSalary,
            tariffs.workingDaysPerMonth
          )
        : null;
    return {
      Periode: period,
      NIK_Karyawan: emp.employeeCode,
      Nama_Karyawan: emp.fullName,
      Status_Karyawan: emp.status,
      Basis_Upah: wageBasis,
      Jenis_Settlement: emp.status === 'Resign' ? 'Final Settlement (Resign)' : 'Reguler',
      Unit_Atau_Klien: emp.entityName,
      Penempatan: emp.placementName || emp.placementArea || '-',
      Acuan_Wilayah_UMR: baseInfo.regionName,
      Base_Gaji: prorata ? prorata.proratedBaseSalary : baseInfo.baseSalary,
      Hari_Hadir: '',
      Tunjangan_Tetap: 0,
      Tunjangan_Tidak_Tetap: 0,
      Lembur_Jam_Kerja: 0,
      Lembur_Jam_Libur: 0,
      Lembur: 0,
      Unit_Insentif: 0,
      Target_KPI_Pct: 0,
      Insentif_Bonus: 0,
      THR: 0,
      Kompensasi_PKWT: 0,
      Kompensasi_Lain: 0,
      Potongan_Alpha_Hari: 0,
      Potongan_Kasbon_Lain: 0,
      Override_BPJS_Kes_Karyawan: '',
      Override_BPJS_TK_Karyawan: '',
      Override_PPh21: '',
      Catatan: prorata
        ? `Prorata Resign ${prorata.activeDays}/${prorata.totalDays} hari kerja (${emp.resignDate ?? ''})`
        : '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Payroll');
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export function buildPayrollRecapWorkbookBytes(
  slips: PayrollSlipRecord[],
  periodLabel: string
): Uint8Array {
  const recapRows = slips.map((s) => ({
    Periode: s.periodLabel,
    Periode_Cut_Off: s.cutoffLabel || '-',
    Jadwal_Gajian: s.paydayLabel || '-',
    NIK_Karyawan: s.employeeCode,
    Nama_Lengkap: s.fullName,
    Basis_Upah: s.wageBasis ?? 'Bulanan',
    Hari_Hadir: s.presentDaysCount ?? 0,
    Jenis_Settlement: s.settlementType ?? 'Reguler',
    Unit_Klien: s.entityName,
    Penempatan: s.placementName,
    Segmen_BPJS: s.bpjsSegment ?? 'PU Lengkap',
    Penanggung_BPJS: s.bpjsContributionBearer ?? 'Karyawan & Perusahaan',
    Sumber_Hitungan: s.calculationSource,
    Sumber_Base_Gaji: s.baseSalarySourceTag,
    Gaji_Pokok: s.baseSalary,
    Tunjangan_Tetap: s.fixedAllowance,
    Tunjangan_Kehadiran: s.attendanceAllowance ?? 0,
    Tunjangan_Variabel: s.variableAllowance,
    Lembur: s.overtimePay,
    Skema_Insentif: s.incentiveScheme ?? 'Manual',
    Insentif_Bonus: s.incentiveBonus,
    THR: s.thrAmount ?? 0,
    Kompensasi_PKWT: s.pkwtCompensation,
    Kompensasi_Lain: s.otherCompensation,
    Total_Bruto: s.grossIncome,
    Pot_BPJS_Kes_1pct: s.bpjsKesEmployee,
    Pot_BPJS_JHT_2pct: s.bpjsTkJhtEmployee,
    Pot_BPJS_JP_1pct: s.bpjsTkJpEmployee,
    Pot_BPJS_BPU: s.bpjsBpuEmployee ?? 0,
    Pot_PPh21: s.pph21Employee,
    Pot_Alpha: s.alphaDeduction,
    Pot_Telat: s.lateDeduction,
    Pot_Kasbon_Lain: s.loanKasbonDeduction + s.otherDeduction,
    Total_Potongan: s.totalDeductions,
    THP_Diterima_Bersih: s.takeHomePay,
    Iuran_Perusahaan_BPJS:
      s.bpjsKesCompany +
      s.bpjsTkJhtCompany +
      s.bpjsTkJpCompany +
      s.bpjsTkJkkCompany +
      s.bpjsTkJkmCompany +
      (s.bpjsBpuCompany ?? 0),
    Total_Biaya_Perusahaan: s.totalCompanyCost,
    Status_Slip: s.status,
  }));

  const transferRows = slips.map((s, idx) => ({
    No: idx + 1,
    NIK_Karyawan: s.employeeCode,
    Nama_Penerima: s.bankAccountHolder || s.fullName,
    Bank: s.bankName,
    No_Rekening: s.bankAccountNumber,
    Nominal_Transfer_THP: s.takeHomePay,
    Keterangan: `Gaji ${periodLabel} - ${s.entityName}`,
    Status: s.status,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recapRows), 'Rekap_Payroll');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(transferRows), 'Transfer_Bank');
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

function parseExcelNumber(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.round(raw);
  const str = String(raw)
    .replace(/Rp/gi, '')
    .replace(/\s+/g, '')
    .replace(/\./g, '')
    .replace(/,/g, '');
  if (!str) return undefined;
  const num = Number(str);
  return Number.isFinite(num) ? Math.round(num) : undefined;
}

function pickCell(row: Record<string, unknown>, keys: string[]): unknown {
  const normalizedMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    normalizedMap.set(k.trim().toLowerCase().replace(/[^a-z0-9]/g, ''), v);
  }
  for (const key of keys) {
    const found = normalizedMap.get(key.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (found !== undefined && found !== '') return found;
  }
  return undefined;
}

export function parseAndValidatePayrollExcel(params: {
  fileBytes: ArrayBuffer | Uint8Array;
  fileName: string;
  period: string;
  mode: ExcelImportMode;
  employees: EmployeeRecord[];
  entities: EntityRecord[];
  tariffs: PayrollTariffConfig;
  attendanceLogs: AttendanceLogRecord[];
  leaveAbsences: LeaveAbsenceRecord[];
  settledResignEmployeeIds?: string[];
}): ExcelImportPreviewResult {
  const {
    fileBytes,
    fileName,
    period,
    mode,
    employees,
    entities,
    tariffs,
    attendanceLogs,
    leaveAbsences,
    settledResignEmployeeIds = [],
  } = params;

  const wb = XLSX.read(fileBytes, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  const sheet = firstSheetName ? wb.Sheets[firstSheetName] : undefined;
  const rawRows = sheet
    ? (XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' }) ?? [])
    : [];

  const seenEmployeeKeys = new Map<string, number>();
  const stagingRows: ExcelStagingRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // Excel 1-indexed + header row
    const rawCode = String(
      pickCell(raw, ['NIK_Karyawan', 'NIK', 'Employee_Code', 'ID_Karyawan', 'Kode']) ?? ''
    ).trim();
    const rawName = String(
      pickCell(raw, ['Nama_Karyawan', 'Nama_Lengkap', 'Nama', 'Full_Name']) ?? ''
    ).trim();

    if (!rawCode && !rawName) return;

    const matchedEmployee = employees.find(
      (e) =>
        e.employeeCode.toLowerCase() === rawCode.toLowerCase() ||
        (rawName && e.fullName.toLowerCase() === rawName.toLowerCase())
    );

    if (!matchedEmployee) {
      stagingRows.push({
        rowNumber,
        rawCode: rawCode || '-',
        rawName: rawName || '-',
        status: 'error',
        message: `NIK / Nama "${rawCode || rawName}" tidak ditemukan di data karyawan PEVORA.`,
      });
      return;
    }

    if (matchedEmployee.status === 'Nonaktif') {
      stagingRows.push({
        rowNumber,
        rawCode,
        rawName,
        status: 'error',
        matchedEmployeeId: matchedEmployee.id,
        matchedEmployeeCode: matchedEmployee.employeeCode,
        matchedEmployeeName: matchedEmployee.fullName,
        message: `Karyawan ${matchedEmployee.employeeCode} berstatus Nonaktif — diblokir agar tidak dibayar ganda.`,
      });
      return;
    }

    if (
      matchedEmployee.status === 'Resign' &&
      settledResignEmployeeIds.includes(matchedEmployee.id)
    ) {
      stagingRows.push({
        rowNumber,
        rawCode,
        rawName,
        status: 'error',
        matchedEmployeeId: matchedEmployee.id,
        matchedEmployeeCode: matchedEmployee.employeeCode,
        matchedEmployeeName: matchedEmployee.fullName,
        message: `Karyawan Resign ${matchedEmployee.employeeCode} sudah menerima Final Settlement yang disetujui — diblokir (Anti-Double Settlement).`,
      });
      return;
    }

    // Anti-Double Layer 2: Detect duplicate NIK inside the same Excel file
    const firstSeenRow = seenEmployeeKeys.get(matchedEmployee.id);
    if (firstSeenRow !== undefined) {
      stagingRows.push({
        rowNumber,
        rawCode,
        rawName,
        status: 'duplicate',
        matchedEmployeeId: matchedEmployee.id,
        matchedEmployeeCode: matchedEmployee.employeeCode,
        matchedEmployeeName: matchedEmployee.fullName,
        message: `Duplikat NIK terdeteksi! ${matchedEmployee.employeeCode} (${matchedEmployee.fullName}) sudah muncul di baris ${firstSeenRow}. Baris ganda diblokir otomatis.`,
      });
      return;
    }
    seenEmployeeKeys.set(matchedEmployee.id, rowNumber);

    const rawMasterBase = resolveEmployeeBaseSalary(
      matchedEmployee,
      entities,
      tariffs.regionalTiers
    ).baseSalary;
    const masterBase =
      matchedEmployee.status === 'Resign'
        ? calculateResignProrataRatio(
            period,
            matchedEmployee.resignDate,
            rawMasterBase,
            tariffs.workingDaysPerMonth
          ).proratedBaseSalary
        : rawMasterBase;

    const excelBase = parseExcelNumber(
      pickCell(raw, ['Base_Gaji', 'Gaji_Pokok', 'Base_Salary'])
    );
    const presentDaysOverride = parseExcelNumber(
      pickCell(raw, ['Hari_Hadir', 'Present_Days'])
    );
    const fixedAllowance =
      parseExcelNumber(pickCell(raw, ['Tunjangan_Tetap', 'Fixed_Allowance'])) ?? 0;
    const variableAllowance =
      parseExcelNumber(
        pickCell(raw, ['Tunjangan_Tidak_Tetap', 'Tunjangan_Variabel', 'Variable_Allowance'])
      ) ?? 0;
    const overtimeWorkdayHours = parseExcelNumber(
      pickCell(raw, ['Lembur_Jam_Kerja', 'Overtime_Workday_Hours'])
    );
    const overtimeHolidayHours = parseExcelNumber(
      pickCell(raw, ['Lembur_Jam_Libur', 'Overtime_Holiday_Hours'])
    );
    const rawOvertimePay = parseExcelNumber(pickCell(raw, ['Lembur', 'Overtime']));
    const overtimePay =
      rawOvertimePay !== undefined && rawOvertimePay > 0
        ? rawOvertimePay
        : overtimeWorkdayHours || overtimeHolidayHours
          ? undefined
          : 0;
    const incentiveUnits = parseExcelNumber(pickCell(raw, ['Unit_Insentif', 'Incentive_Units']));
    const incentiveAchievementPct = parseExcelNumber(
      pickCell(raw, ['Target_KPI_Pct', 'Pencapaian_KPI', 'KPI_Pct'])
    );
    const rawIncentiveBonus = parseExcelNumber(
      pickCell(raw, ['Insentif_Bonus', 'Insentif', 'Bonus'])
    );
    const incentiveBonus =
      rawIncentiveBonus !== undefined && rawIncentiveBonus > 0
        ? rawIncentiveBonus
        : incentiveUnits || incentiveAchievementPct
          ? undefined
          : 0;
    const thrAmountOverride = parseExcelNumber(pickCell(raw, ['THR', 'THR_Amount']));
    const pkwtCompensation =
      parseExcelNumber(pickCell(raw, ['Kompensasi_PKWT', 'Kompensasi'])) ?? 0;
    const otherCompensation =
      parseExcelNumber(pickCell(raw, ['Kompensasi_Lain', 'Other_Compensation'])) ?? 0;
    const alphaDaysOverride = parseExcelNumber(
      pickCell(raw, ['Potongan_Alpha_Hari', 'Alpha_Hari', 'Alpha'])
    );
    const loanKasbonDeduction =
      parseExcelNumber(pickCell(raw, ['Potongan_Kasbon_Lain', 'Kasbon', 'Potongan_Lain'])) ?? 0;
    const notes = String(pickCell(raw, ['Catatan', 'Notes']) ?? '').trim();

    const overrideBpjsKes =
      mode === 'full-override'
        ? parseExcelNumber(
            pickCell(raw, ['Override_BPJS_Kes_Karyawan', 'Pot_BPJS_Kes_1pct', 'BPJS_Kes'])
          )
        : undefined;
    const overrideBpjsTk =
      mode === 'full-override'
        ? parseExcelNumber(
            pickCell(raw, ['Override_BPJS_TK_Karyawan', 'Pot_BPJS_JHT_2pct', 'BPJS_TK'])
          )
        : undefined;
    const overridePph21 =
      mode === 'full-override'
        ? parseExcelNumber(pickCell(raw, ['Override_PPh21', 'Pot_PPh21', 'PPh21']))
        : undefined;

    let mismatchWarning: string | undefined;
    if (typeof excelBase === 'number' && excelBase !== masterBase) {
      mismatchWarning =
        mode === 'full-override'
          ? `Base Gaji Excel (${formatRupiahDot(excelBase)}) berbeda dari Master (${formatRupiahDot(masterBase)}) — memakai angka Excel.`
          : `Base Gaji Excel (${formatRupiahDot(excelBase)}) berbeda dari Master (${formatRupiahDot(masterBase)}) — Mode Variabel tetap memakai Base Master.`;
    }

    const slip = computePayrollSlip({
      period,
      employee: matchedEmployee,
      entities,
      tariffs,
      attendanceLogs,
      leaveAbsences,
      calculationSource:
        mode === 'full-override'
          ? 'Import Excel (Override Final)'
          : 'Import Excel (Variabel)',
      sourceFileName: fileName,
      excelBaseMismatchWarning: mismatchWarning,
      edits: {
        baseSalaryOverride: mode === 'full-override' ? excelBase : undefined,
        presentDaysOverride,
        fixedAllowance,
        variableAllowance,
        overtimePay,
        overtimeWorkdayHours,
        overtimeHolidayHours,
        incentiveBonus,
        incentiveUnits,
        incentiveAchievementPct,
        thrAmountOverride,
        pkwtCompensation,
        otherCompensation,
        alphaDaysOverride,
        loanKasbonDeduction,
        notes: notes || undefined,
      },
      overrides:
        mode === 'full-override'
          ? {
              bpjsKesEmployee: overrideBpjsKes,
              bpjsTkEmployee: overrideBpjsTk,
              pph21Employee: overridePph21,
            }
          : undefined,
    });

    const resignWarningText =
      matchedEmployee.status === 'Resign'
        ? `Final Settlement karyawan Resign (${matchedEmployee.resignDate ?? 'tgl belum diisi'}) · THP ${formatRupiahDot(slip.takeHomePay)}`
        : '';

    const hasWarning = Boolean(
      mismatchWarning || slip.belowUmrWarning || matchedEmployee.status === 'Resign'
    );
    stagingRows.push({
      rowNumber,
      rawCode,
      rawName,
      status: hasWarning ? 'warning' : 'valid',
      message:
        mismatchWarning ||
        (slip.belowUmrWarning
          ? `Gaji (${formatRupiahDot(slip.baseSalary)}) di bawah UMR wilayah ${slip.regionName} (${formatRupiahDot(slip.umrReference)}).`
          : resignWarningText || `Siap diterapkan · THP ${formatRupiahDot(slip.takeHomePay)}`),
      matchedEmployeeId: matchedEmployee.id,
      matchedEmployeeCode: matchedEmployee.employeeCode,
      matchedEmployeeName: matchedEmployee.fullName,
      excelBaseSalary: excelBase,
      masterBaseSalary: masterBase,
      slip,
    });
  });

  return {
    fileName,
    mode,
    totalRows: stagingRows.length,
    validCount: stagingRows.filter((r) => r.status === 'valid').length,
    warningCount: stagingRows.filter((r) => r.status === 'warning').length,
    duplicateCount: stagingRows.filter((r) => r.status === 'duplicate').length,
    errorCount: stagingRows.filter((r) => r.status === 'error').length,
    rows: stagingRows,
  };
}
