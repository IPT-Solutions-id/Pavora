import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  IdCard,
  MapPin,
  PenTool,
  ScanFace,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  AttendanceLogRecord,
  ContractHistoryItem,
  EmployeeActivityReportRecord,
  EmployeeRecord,
  LeaveAbsenceRecord,
  formatIndonesianDate,
  getContractEocIndicator,
  resolveEmployeeWorkSchedule,
} from '../../data/masterAdminData';
import { formatRupiahDot } from '../../utils/pkwtDocument';
import { isValidMapsUrl } from '../../utils/mapsUrl';
import type { PayrollSlipRecord } from '../../utils/payrollCalculator';

export type EmployeeDeepLinkTarget =
  | 'emp-home'
  | 'emp-attendance'
  | 'emp-activity'
  | 'emp-leave'
  | 'emp-contract'
  | 'emp-signature'
  | 'emp-profile';

interface EmployeeHomeViewProps {
  employee: EmployeeRecord;
  workSchedule: ReturnType<typeof resolveEmployeeWorkSchedule>;
  todayLabel: string;
  todayAttendance: AttendanceLogRecord | null;
  isFaceEnrolled: boolean;
  eocIndicator: ReturnType<typeof getContractEocIndicator>;
  contractSequenceLabel: string;
  contractDaysRemaining: number | null;
  pendingUnsignedContract: ContractHistoryItem | null;
  contractHistoryCount: number;
  activeContractNumber: string;
  remainingAnnualLeave: number;
  annualLeaveQuota: number;
  leaveApprovalFlow: string;
  docProgress: { completed: number; total: number };
  myAttendanceLogs: AttendanceLogRecord[];
  myLeaves: LeaveAbsenceRecord[];
  myActivityReports: EmployeeActivityReportRecord[];
  myPublishedSlips: PayrollSlipRecord[];
  estimatedNetSalary: number;
  hadirCount: number;
  telatCount: number;
  onOpenCamera: (mode: 'enroll' | 'checkin' | 'checkout') => void;
  onOpenSlipModal: (slip: PayrollSlipRecord) => void;
  onNavigate: (target: EmployeeDeepLinkTarget) => void;
}

const INDONESIAN_WEEKDAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const INDONESIAN_MONTHS = [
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

function getTimeOfDayGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 11) return 'Selamat Pagi';
  if (hour < 15) return 'Selamat Siang';
  if (hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function formatClockWib(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatFullIndonesianWeekdayDate(date: Date): string {
  const dayName = INDONESIAN_WEEKDAYS[date.getDay()] ?? 'Hari ini';
  const dd = String(date.getDate()).padStart(2, '0');
  const monthName = INDONESIAN_MONTHS[date.getMonth()] ?? '';
  return `${dayName}, ${dd} ${monthName} ${date.getFullYear()}`;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface RecentFeedItem {
  id: string;
  category: string;
  title: string;
  meta: string;
  statusLabel: string;
  statusTone: 'success' | 'warning' | 'danger' | 'info';
  target: EmployeeDeepLinkTarget;
}

export const EmployeeHomeView: React.FC<EmployeeHomeViewProps> = ({
  employee,
  workSchedule,
  todayLabel,
  todayAttendance,
  isFaceEnrolled,
  eocIndicator,
  contractSequenceLabel,
  contractDaysRemaining,
  pendingUnsignedContract,
  contractHistoryCount,
  activeContractNumber,
  remainingAnnualLeave,
  annualLeaveQuota,
  leaveApprovalFlow,
  docProgress,
  myAttendanceLogs,
  myLeaves,
  myActivityReports,
  myPublishedSlips,
  estimatedNetSalary,
  hadirCount,
  telatCount,
  onOpenCamera,
  onOpenSlipModal,
  onNavigate,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [showSalaryAmount, setShowSalaryAmount] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const latestPublishedSlip = myPublishedSlips[0] ?? null;
  const displayedSalaryValue = latestPublishedSlip
    ? latestPublishedSlip.takeHomePay
    : estimatedNetSalary;

  const totalPresentDays = hadirCount + telatCount;
  const targetMonthlyWorkDays = 22;
  const attendanceProgressPct = Math.min(
    100,
    Math.round((totalPresentDays / targetMonthlyWorkDays) * 100)
  );
  const docProgressPct =
    docProgress.total > 0
      ? Math.min(100, Math.round((docProgress.completed / docProgress.total) * 100))
      : 0;

  const hasCheckedIn = Boolean(todayAttendance && todayAttendance.checkIn !== '—');
  const hasCheckedOut = Boolean(todayAttendance && todayAttendance.checkOut !== '—');
  const needsPkwtSignature = Boolean(
    pendingUnsignedContract || (employee.contractType === 'PKWT' && contractHistoryCount === 0)
  );

  const recentFeedItems = useMemo<RecentFeedItem[]>(() => {
    const items: RecentFeedItem[] = [];

    if (latestPublishedSlip) {
      items.push({
        id: `slip-${latestPublishedSlip.id}`,
        category: 'Slip Gaji',
        title: `Slip Gaji ${latestPublishedSlip.periodLabel} telah terbit`,
        meta: `Disetujui ${latestPublishedSlip.approvedBy || 'Master Admin'} · Siap unduh PDF`,
        statusLabel: 'Terbit',
        statusTone: 'success',
        target: 'emp-contract',
      });
    }

    myLeaves.slice(0, 2).forEach((leave) => {
      const tone: RecentFeedItem['statusTone'] =
        leave.status === 'Disetujui'
          ? 'success'
          : leave.status === 'Alpha' || leave.status === 'Ditolak'
            ? 'danger'
            : 'warning';
      items.push({
        id: `leave-${leave.id}`,
        category: 'Cuti & Izin',
        title: `${leave.type} (${leave.daysCount} hari)`,
        meta: leave.dateRange,
        statusLabel: leave.status,
        statusTone: tone,
        target: 'emp-leave',
      });
    });

    myActivityReports.slice(0, 2).forEach((rep) => {
      const tone: RecentFeedItem['statusTone'] =
        rep.progressStatus === 'Selesai'
          ? 'success'
          : rep.progressStatus === 'Terkendala'
            ? 'danger'
            : 'info';
      items.push({
        id: `act-${rep.id}`,
        category: 'Kegiatan',
        title: rep.title,
        meta: `${formatIndonesianDate(rep.activityDate)} · ${rep.targetBranchName || rep.targetEntityName}`,
        statusLabel: rep.progressStatus,
        statusTone: tone,
        target: 'emp-activity',
      });
    });

    return items.slice(0, 4);
  }, [latestPublishedSlip, myLeaves, myActivityReports]);

  const quickActions: Array<{
    id: string;
    label: string;
    detail: string;
    target: EmployeeDeepLinkTarget;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'qa-activity',
      label: 'Lapor Kegiatan',
      detail: `${myActivityReports.length} catatan · Kamera GPS`,
      target: 'emp-activity',
      icon: ClipboardList,
    },
    {
      id: 'qa-leave',
      label: 'Ajukan Cuti / SKD',
      detail: `Sisa ${remainingAnnualLeave} dari ${annualLeaveQuota} hari`,
      target: 'emp-leave',
      icon: CalendarCheck2,
    },
    {
      id: 'qa-slip',
      label: 'Slip Gaji & PKWT',
      detail: `${myPublishedSlips.length} slip resmi · ${contractSequenceLabel}`,
      target: 'emp-contract',
      icon: Wallet,
    },
    {
      id: 'qa-profile',
      label: 'BPJS & Profil',
      detail: `Berkas ${docProgress.completed}/${docProgress.total} · Ubah PIN`,
      target: 'emp-profile',
      icon: IdCard,
    },
  ];

  return (
    <div className="space-y-6" data-testid="employee-home-view">
      {/* =================================================================== */}
      {/* 1. HERO SPLIT: PERSONAL GREETING + LIVE CLOCK & 1-CLICK ATTENDANCE  */}
      {/* =================================================================== */}
      <section
        aria-label="Ringkasan Harian Karyawan"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Left: Personal Identity & Shift Spotlight */}
        <div className="lg:col-span-7 relative overflow-hidden bg-[#102B69] text-white border border-[#102B69] rounded-[8px] p-6 sm:p-7 flex flex-col justify-between gap-6">
          {/* Subtle architectural blueprint lines */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 w-64 h-64 text-white opacity-[0.06]"
            viewBox="0 0 200 200"
            fill="none"
          >
            <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="100" cy="100" r="58" stroke="currentColor" strokeWidth="1" />
            <path d="M12 100H188M100 12V188" stroke="currentColor" strokeWidth="1" />
          </svg>

          <div className="relative space-y-4">
            {/* Quiet unboxed metadata line (Zero-pill discipline) */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#BFDBFE] font-medium">
              <span className="font-mono tabular-nums text-white font-semibold">
                NIK {employee.employeeCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{employee.employmentType}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#86EFAC] font-semibold">{employee.status}</span>
              {eocIndicator.isExpiring && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FDE68A] font-semibold">{eocIndicator.badgeLabel}</span>
                </>
              )}
            </div>

            <div className="flex items-start gap-4">
              {employee.faceBiometric?.referenceSnapshot ? (
                <img
                  src={employee.faceBiometric.referenceSnapshot}
                  alt={employee.fullName}
                  className="w-14 h-14 rounded-[8px] object-cover border border-white/25 shrink-0"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-14 h-14 rounded-[8px] bg-[#1468E8] border border-white/20 flex items-center justify-center text-base font-extrabold text-white tracking-tight shrink-0"
                >
                  {getInitials(employee.fullName)}
                </div>
              )}

              <div className="min-w-0">
                <h2
                  className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-snug"
                  style={{ textWrap: 'balance' }}
                >
                  {getTimeOfDayGreeting(now)}, {employee.fullName}
                </h2>
                <p className="text-xs sm:text-sm text-[#DBEAFE] mt-1 leading-relaxed">
                  {employee.position} ·{' '}
                  <strong className="text-white font-semibold">{employee.entityName}</strong>
                  {employee.placementName ? ` · ${employee.placementName}` : ''}
                  {employee.placementArea ? ` (${employee.placementArea})` : ''}
                </p>
                {employee.placementMapsUrl && isValidMapsUrl(employee.placementMapsUrl) && (
                  <a
                    href={employee.placementMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#93C5FD] hover:text-white mt-2 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buka Lokasi Penempatan di Maps</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Hairline-separated Shift & Contract Strip */}
          <div className="relative pt-4 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-[#93C5FD] font-medium">
                Jadwal Shift ({workSchedule.policySourceLabel})
              </p>
              <p className="text-white font-bold tabular-nums mt-0.5">
                {workSchedule.checkInTime} – {workSchedule.checkOutTime} WIB
              </p>
              <p className="text-[#DBEAFE]/80 mt-0.5 tabular-nums">
                Toleransi {workSchedule.lateToleranceMinutes} mnt · {workSchedule.workDays}
              </p>
            </div>

            <div>
              <p className="text-[#93C5FD] font-medium">Masa Kontrak ({contractSequenceLabel})</p>
              <p className="text-white font-bold tabular-nums mt-0.5">
                {employee.contractType === 'PKWTT'
                  ? 'Karyawan Tetap (PKWTT)'
                  : contractDaysRemaining !== null
                    ? `Sisa ${contractDaysRemaining} hari aktif`
                    : formatIndonesianDate(employee.contractEndDate)}
              </p>
              <p className="text-[#DBEAFE]/80 mt-0.5 tabular-nums">
                {employee.contractType === 'PKWTT'
                  ? `Bergabung ${formatIndonesianDate(employee.joinDate)}`
                  : `Berakhir ${formatIndonesianDate(employee.contractEndDate)}`}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Live Clock & 1-Click Attendance Action Card */}
        <div
          data-testid="employee-home-attendance-card"
          className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-[8px] p-6 flex flex-col justify-between gap-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#64748B]">
                {formatFullIndonesianWeekdayDate(now)}
              </p>
              <p
                data-testid="employee-home-live-clock"
                className="text-3xl font-extrabold text-[#102B69] font-mono tabular-nums tracking-tight mt-1"
              >
                {formatClockWib(now)}{' '}
                <span className="text-xs font-sans font-bold text-[#64748B] align-baseline">
                  WIB
                </span>
              </p>
            </div>
            <div className="text-right text-xs">
              <p className="text-[#64748B] font-medium">Biometrik Wajah</p>
              <p
                className={`font-bold mt-0.5 ${
                  isFaceEnrolled ? 'text-[#16A36A]' : 'text-[#B87D00]'
                }`}
              >
                {isFaceEnrolled ? 'Terdaftar' : 'Wajib Daftar'}
              </p>
            </div>
          </div>

          {/* Today's Check-in / Check-out Readout */}
          <div className="grid grid-cols-2 divide-x divide-[#E2E8F0] border-y border-[#E2E8F0] py-3.5">
            <div className="pr-4">
              <p className="text-[11px] font-medium text-[#64748B]">Jam Masuk ({todayLabel})</p>
              <p className="text-lg font-extrabold text-[#102B69] font-mono tabular-nums mt-0.5">
                {hasCheckedIn ? todayAttendance?.checkIn : '--:--'}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {hasCheckedIn
                  ? todayAttendance?.status === 'Telat'
                    ? `Telat ${todayAttendance.lateMinutes} mnt`
                    : 'Tepat waktu'
                  : 'Belum tercatat'}
              </p>
            </div>
            <div className="pl-4">
              <p className="text-[11px] font-medium text-[#64748B]">Jam Pulang</p>
              <p className="text-lg font-extrabold text-[#102B69] font-mono tabular-nums mt-0.5">
                {hasCheckedOut ? todayAttendance?.checkOut : '--:--'}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {hasCheckedOut ? 'Shift selesai' : hasCheckedIn ? 'Sedang bertugas' : 'Menunggu masuk'}
              </p>
            </div>
          </div>

          {/* Primary Single Dominant CTA */}
          <div className="space-y-2">
            {!isFaceEnrolled ? (
              <button
                type="button"
                onClick={() => onOpenCamera('enroll')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-white bg-[#FF7A1A] hover:bg-[#E06810] rounded-[6px] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ScanFace className="w-4 h-4" aria-hidden="true" />
                <span>Registrasi Wajah Wajib Dulu</span>
              </button>
            ) : !hasCheckedIn ? (
              <button
                type="button"
                onClick={() => onOpenCamera('checkin')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-white bg-[#16A36A] hover:bg-[#128557] rounded-[6px] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Clock-In Wajah Live</span>
              </button>
            ) : !hasCheckedOut ? (
              <button
                type="button"
                onClick={() => onOpenCamera('checkout')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-white bg-[#1468E8] hover:bg-[#102B69] rounded-[6px] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Clock-Out Wajah Live</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F0FDF4] border border-[#BBF7D0] rounded-[6px] text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#16A36A]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Presensi Hari Ini Selesai</span>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('emp-activity')}
                  className="font-bold text-[#102B69] hover:text-[#1468E8] cursor-pointer whitespace-nowrap"
                >
                  Lapor Kegiatan →
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. CONTEXTUAL ATTENTION CALLOUTS (ONLY WHEN REQUIRED)               */}
      {/* =================================================================== */}
      {!isFaceEnrolled && (
        <div
          role="alert"
          className="bg-[#FFF8EB] border border-[#F59E0B]/45 rounded-[8px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B87D00] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#102B69]">
                Registrasi Wajah Wajib Diselesaikan Sebelum Absen
              </p>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                Daftarkan wajah asli Anda sekali melalui kamera langsung untuk membuka akses Clock-In
                dan Clock-Out anti-spoof.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenCamera('enroll')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1468E8] hover:bg-[#102B69] rounded-[6px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Daftar Wajah Sekarang
          </button>
        </div>
      )}

      {needsPkwtSignature && (
        <div
          role="alert"
          data-testid="emp-pending-pkwt-alert"
          className="bg-[#EAF2FF] border border-[#1468E8]/35 rounded-[8px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <PenTool className="w-5 h-5 text-[#1468E8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#102B69]">
                {pendingUnsignedContract?.sequenceLabel ?? 'PKWT Ke-1'} (
                {pendingUnsignedContract?.contractNumber ?? activeContractNumber}) Menunggu TTD Anda
              </p>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                Periode{' '}
                {formatIndonesianDate(pendingUnsignedContract?.startDate ?? employee.joinDate)} –{' '}
                {pendingUnsignedContract?.endDate || employee.contractEndDate
                  ? formatIndonesianDate(
                      pendingUnsignedContract?.endDate ?? employee.contractEndDate
                    )
                  : 'Tetap'}
                . Tinjau isi kontrak kerja terlebih dahulu sebelum menyetujui tanda tangan digital.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('emp-signature')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1468E8] hover:bg-[#102B69] rounded-[6px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Tinjau &amp; TTD PKWT
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. QUICK ACTION STRIP (4 INTERACTIVE SHORTCUTS)                     */}
      {/* =================================================================== */}
      <section aria-label="Akses Cepat Karyawan">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                data-testid={action.id}
                onClick={() => onNavigate(action.target)}
                className="group bg-white border border-[#E2E8F0] hover:border-[#1468E8] hover:bg-[#F8FAFF] rounded-[8px] p-4 text-left transition-all duration-150 cursor-pointer flex items-start gap-3.5"
              >
                <span className="w-10 h-10 rounded-[6px] bg-[#EAF2FF] text-[#1468E8] group-hover:bg-[#1468E8] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-bold text-[#102B69] group-hover:text-[#1468E8] truncate transition-colors">
                    {action.label}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5 truncate tabular-nums">
                    {action.detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 4. VISUAL SUMMARY ROW (3 CLEAN METRIC CARDS + SALARY PRIVACY)       */}
      {/* =================================================================== */}
      <section
        aria-label="Ringkasan Kehadiran, Slip Gaji, dan Kepesertaan"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {/* Card A: Monthly Attendance Progress */}
        <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#64748B]">Kehadiran Bulan Berjalan</p>
              <p className="text-2xl font-extrabold text-[#102B69] tabular-nums mt-1">
                {totalPresentDays}{' '}
                <span className="text-sm font-semibold text-[#64748B]">
                  / {targetMonthlyWorkDays} Hari
                </span>
              </p>
            </div>
            <Clock className="w-4 h-4 text-[#1468E8] shrink-0 mt-0.5" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1468E8] rounded-full transition-all duration-300"
                style={{ width: `${attendanceProgressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
              <span>
                Tepat Waktu <strong className="text-[#16A36A]">{hadirCount}</strong> · Telat{' '}
                <strong className="text-[#B87D00]">{telatCount}</strong>
              </span>
              <span>Sisa Cuti {remainingAnnualLeave} hr</span>
            </div>
          </div>
        </div>

        {/* Card B: Latest Payslip with Privacy Mask Toggle */}
        <div
          data-testid="employee-home-salary-card"
          className="bg-white border border-[#E2E8F0] rounded-[8px] p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#64748B] truncate">
                {latestPublishedSlip
                  ? `Slip Gaji Resmi · ${latestPublishedSlip.periodLabel}`
                  : 'Estimasi Take Home Pay'}
              </p>
              <p
                data-testid="employee-home-salary-value"
                className="text-2xl font-extrabold text-[#16A36A] font-mono tabular-nums mt-1"
              >
                {showSalaryAmount ? formatRupiahDot(displayedSalaryValue) : 'Rp ••••••••'}
              </p>
            </div>
            <button
              type="button"
              data-testid="toggle-salary-privacy"
              onClick={() => setShowSalaryAmount((prev) => !prev)}
              aria-label={showSalaryAmount ? 'Sembunyikan nominal gaji' : 'Tampilkan nominal gaji'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#102B69] bg-[#F5F7FA] hover:bg-[#EAF2FF] border border-[#E2E8F0] rounded-[4px] shrink-0 cursor-pointer transition-colors"
            >
              {showSalaryAmount ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lihat</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] text-xs">
            <span className="text-[#64748B] truncate">
              {latestPublishedSlip ? 'Resmi disetujui Payroll' : `Bank ${employee.bankName}`}
            </span>
            {latestPublishedSlip ? (
              <button
                type="button"
                onClick={() => onOpenSlipModal(latestPublishedSlip)}
                className="inline-flex items-center gap-1 font-bold text-[#1468E8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buka PDF</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('emp-contract')}
                className="inline-flex items-center gap-1 font-bold text-[#1468E8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Rincian</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Card C: BPJS & Document Readiness */}
        <div className="bg-white border border-[#E2E8F0] rounded-[8px] p-5 flex flex-col justify-between gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#64748B]">BPJS &amp; Kelengkapan Berkas</p>
              <p className="text-xs text-[#102B69] font-semibold mt-1.5 tabular-nums">
                JKN-KIS:{' '}
                <span className={employee.bpjsKesehatanNumber ? 'text-[#16A36A]' : 'text-[#B87D00]'}>
                  {employee.bpjsKesehatanNumber ? 'Aktif' : 'Belum diisi'}
                </span>{' '}
                · KPJ:{' '}
                <span
                  className={employee.bpjsKetenagakerjaanNumber ? 'text-[#16A36A]' : 'text-[#B87D00]'}
                >
                  {employee.bpjsKetenagakerjaanNumber ? 'Aktif' : 'Belum diisi'}
                </span>
              </p>
            </div>
            <ShieldCheck className="w-4 h-4 text-[#16A36A] shrink-0 mt-0.5" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] tabular-nums">
              <span className="text-[#64748B]">
                Kelengkapan {docProgress.completed}/{docProgress.total} berkas
              </span>
              <span className="font-bold text-[#102B69]">{docProgressPct}%</span>
            </div>
            <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#16A36A] rounded-full transition-all duration-300"
                style={{ width: `${docProgressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#64748B] truncate">
              Alur Cuti: {leaveApprovalFlow}
            </p>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 5. LOWER 2-COLUMN SPLIT: RECENT ATTENDANCE + LIVE ACTIVITY FEED     */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Recent Attendance Logs */}
        <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-[8px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#102B69]">Riwayat Presensi Terakhir</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Tersinkronisasi otomatis dengan laporan kehadiran HR &amp; Payroll
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('emp-attendance')}
              className="text-xs font-semibold text-[#1468E8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {myAttendanceLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-[#F8FAFC] transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#102B69] tabular-nums">{log.dateLabel}</p>
                  <p className="text-[#64748B] mt-0.5 truncate max-w-[320px]">{log.locationUsed}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-semibold text-[#172033] font-mono">
                    {log.checkIn} – {log.checkOut}
                  </p>
                  <p
                    className={`font-bold mt-0.5 ${
                      log.status === 'Hadir'
                        ? 'text-[#16A36A]'
                        : log.status === 'Telat'
                          ? 'text-[#B87D00]'
                          : 'text-[#1468E8]'
                    }`}
                  >
                    {log.status}
                    {log.faceVerified ? ` · Wajah ${log.faceMatchScore ?? 95}%` : ''}
                  </p>
                </div>
              </div>
            ))}
            {myAttendanceLogs.length === 0 && (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-[#64748B]">Belum ada catatan presensi tercatat.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('emp-attendance')}
                  className="text-xs font-semibold text-[#1468E8] hover:underline cursor-pointer"
                >
                  Buka Halaman Presensi
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right: Latest Updates & Activity Feed */}
        <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-[8px] overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#102B69]">Pembaruan Terbaru</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Status pengajuan cuti, kegiatan &amp; slip gaji Anda
              </p>
            </div>
            <span className="text-xs font-semibold text-[#64748B] tabular-nums">
              {recentFeedItems.length} item
            </span>
          </div>

          <div className="divide-y divide-[#E2E8F0] flex-1">
            {recentFeedItems.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-[#64748B]">
                  Belum ada pembaruan cuti, laporan kegiatan, atau slip gaji terbaru.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('emp-activity')}
                  className="text-xs font-semibold text-[#1468E8] hover:underline cursor-pointer"
                >
                  Buat Laporan Kegiatan Pertama
                </button>
              </div>
            ) : (
              recentFeedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.target)}
                  className="w-full px-6 py-3.5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#64748B]">{item.category}</p>
                    <p className="text-xs font-bold text-[#102B69] mt-0.5 truncate">{item.title}</p>
                    <p className="text-[11px] text-[#64748B] mt-0.5 truncate tabular-nums">
                      {item.meta}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-bold whitespace-nowrap shrink-0 mt-0.5 ${
                      item.statusTone === 'success'
                        ? 'text-[#16A36A]'
                        : item.statusTone === 'danger'
                          ? 'text-[#DC3545]'
                          : item.statusTone === 'warning'
                            ? 'text-[#B87D00]'
                            : 'text-[#1468E8]'
                    }`}
                  >
                    {item.statusLabel}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
