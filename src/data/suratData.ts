// Katalog 10 template surat HR SWAPRO (master bersih, tag {..}) + helper penomoran.
// Template docx ada di public/templates-surat/<KODE>.docx dan dibangun lewat
// scripts/surat-templates/build_templates.py.

export type SuratCode =
  | 'SKK'
  | 'SKPK'
  | 'SKPB'
  | 'SKN'
  | 'KJS'
  | 'BKK'
  | 'PKK'
  | 'ST'
  | 'MUTASI'
  | 'SP';

export type SuratSignerRole = 'hc' | 'dirut';
export type SuratSubjectType = 'employee' | 'mitra';

export interface SuratTemplateDef {
  code: SuratCode;
  title: string;
  /** kode dokumen di nomor surat: 0001/<kode>/<dept>/<romawi>/<tahun> */
  documentCode: string;
  /** divisi penerbit: SI-HC (Human Capital) atau SI-DOP (Direktur Operasional) */
  department: string;
  signer: SuratSignerRole;
  subject: SuratSubjectType;
  description: string;
  /** field yang wajib diisi di form */
  requiredFields: string[];
}

export const SURAT_TEMPLATES: SuratTemplateDef[] = [
  {
    code: 'SKK',
    title: 'Surat Keterangan Kerja',
    documentCode: 'SKK',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'employee',
    description: 'Keterangan aktif bekerja (mis. syarat training/administrasi).',
    requiredFields: ['nama_pekerja', 'nip', 'jabatan', 'penempatan', 'mulai_hari', 'mulai_bulan', 'mulai_tahun', 'periode_akhir', 'keperluan'],
  },
  {
    code: 'SKPK',
    title: 'Surat Keterangan Pengalaman Kerja',
    documentCode: 'SKPK',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'employee',
    description: 'Paklaring / rekomendasi setelah hubungan kerja berakhir.',
    requiredFields: ['nama_pekerja', 'nip', 'jabatan', 'penempatan', 'mulai_hari', 'mulai_bulan', 'mulai_tahun', 'akhir_hari', 'akhir_bulan', 'akhir_tahun'],
  },
  {
    code: 'SKPB',
    title: 'Surat Keterangan Pernah Bekerja',
    documentCode: 'SKPB',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'employee',
    description: 'Pengganti referensi kerja dengan periode kerja.',
    requiredFields: ['nama_pekerja', 'nip', 'jabatan', 'penempatan', 'tanggal_mulai', 'tanggal_akhir'],
  },
  {
    code: 'SKN',
    title: 'Surat Keterangan Non Aktif Bekerja',
    documentCode: 'SKN',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'employee',
    description: 'Keterangan sudah tidak aktif bekerja sejak tanggal tertentu.',
    requiredFields: ['nama_pekerja', 'nip', 'jabatan', 'penempatan', 'tanggal_nonaktif'],
  },
  {
    code: 'KJS',
    title: 'Surat Keterangan Masih Aktif Kerjasama',
    documentCode: 'KJS',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'mitra',
    description: 'Keterangan mitra masih aktif (mis. syarat KPJ).',
    requiredFields: ['nama_mitra', 'nomor_ktp', 'alamat_ktp', 'tanggal_mulai_kerjasama', 'keperluan'],
  },
  {
    code: 'BKK',
    title: 'Surat Keterangan Berakhirnya Kerjasama Kemitraan',
    documentCode: 'BKK',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'mitra',
    description: 'Paklaring mitra + klausul release.',
    requiredFields: ['nama_mitra', 'nomor_ktp', 'posisi_mitra', 'alamat_ktp', 'tanggal_berakhir'],
  },
  {
    code: 'PKK',
    title: 'Surat Pemberitahuan Pemutusan Kerjasama Kemitraan',
    documentCode: 'PKK',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'mitra',
    description: 'Pemberitahuan pemutusan kerjasama kemitraan.',
    requiredFields: ['nama_mitra', 'alamat_mitra', 'tanggal_berakhir'],
  },
  {
    code: 'ST',
    title: 'Surat Tugas',
    documentCode: 'ST',
    department: 'SI-DOP',
    signer: 'dirut',
    subject: 'employee',
    description: 'Penugasan karyawan untuk mewakili perusahaan.',
    requiredFields: ['nama_pekerja', 'nip', 'jabatan', 'nomor_ktp', 'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'alamat', 'uraian_tugas', 'tanggal_berlaku'],
  },
  {
    code: 'MUTASI',
    title: 'Surat Keputusan Mutasi',
    documentCode: 'Mutasi',
    department: 'SI-DOP',
    signer: 'dirut',
    subject: 'employee',
    description: 'Mutasi area/jabatan beserta perubahan penghasilan.',
    requiredFields: ['nama_pekerja', 'tempat_lahir', 'tanggal_lahir', 'alamat', 'area_asal', 'area_baru', 'jabatan', 'tanggal_berlaku_mutasi', 'masa_berlaku_pkwt', 'gaji_pokok', 'gaji_terbilang'],
  },
  {
    code: 'SP',
    title: 'Surat Peringatan',
    documentCode: 'SP-1',
    department: 'SI-HC',
    signer: 'hc',
    subject: 'employee',
    description: 'Surat peringatan (SP-1/SP-2/SP-3) atas pelanggaran.',
    requiredFields: ['nama_pekerja', 'nip', 'jabatan', 'unit_kerja', 'pasal', 'pelanggaran', 'jenis_sp', 'masa_berlaku'],
  },
];

export function findSuratTemplate(code: SuratCode): SuratTemplateDef | undefined {
  return SURAT_TEMPLATES.find((t) => t.code === code);
}

const ROMAN_MONTHS = [
  'I', 'II', 'III', 'IV', 'V', 'VI',
  'VII', 'VIII', 'IX', 'X', 'XI', 'XII',
];

export function toRomanMonth(monthIndex0: number): string {
  return ROMAN_MONTHS[Math.max(0, Math.min(11, monthIndex0))] ?? 'I';
}

/** Nomor surat: 0001/SKK/SI-HC/XII/2026 */
export function buildSuratNumber(params: {
  sequence: number;
  documentCode: string;
  department: string;
  date: Date;
}): string {
  const seq = String(Math.max(1, params.sequence)).padStart(4, '0');
  const roman = toRomanMonth(params.date.getMonth());
  const year = params.date.getFullYear();
  return `${seq}/${params.documentCode}/${params.department}/${roman}/${year}`;
}

/** "26 Desember 2026" untuk template: {tanggal_surat} & {kota_surat} */
export function formatSuratDate(date: Date): string {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/** Pecah tanggal ISO "2018-11-21" jadi {hari, bulan, tahun} untuk template. */
export function splitIsoDateParts(iso: string): {
  hari: string;
  bulan: string;
  tahun: string;
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return { hari: '', bulan: '', tahun: '' };
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const mm = Number(m[2]);
  return {
    hari: m[3],
    bulan: monthNames[mm - 1] ?? m[2],
    tahun: m[1],
  };
}

export interface SuratRecord {
  id: string;
  code: SuratCode;
  number: string;
  subjectName: string;
  subjectRefId?: string;
  employeeCode?: string;
  createdAt: string;
  createdBy: string;
  /** nilai tag yang dipakai saat render — disimpan agar surat bisa diterbitkan ulang */
  values: Record<string, string>;
}

export interface SuratFieldMeta {
  label: string;
  /** textarea untuk teks panjang */
  multiline?: boolean;
  placeholder?: string;
}

export const SURAT_FIELD_META: Record<string, SuratFieldMeta> = {
  nama_pekerja: { label: 'Nama Pekerja' },
  nip: { label: 'NIP / Kode Karyawan', placeholder: 'SWA-000000-0' },
  jabatan: { label: 'Jabatan' },
  penempatan: { label: 'Penempatan / Area' },
  unit_kerja: { label: 'Unit Kerja' },
  nomor_ktp: { label: 'Nomor KTP (16 digit)' },
  tempat_lahir: { label: 'Tempat Lahir' },
  tanggal_lahir: { label: 'Tanggal Lahir', placeholder: '01 Januari 1995' },
  jenis_kelamin: { label: 'Jenis Kelamin', placeholder: 'Laki-Laki / Perempuan' },
  alamat: { label: 'Alamat', multiline: true },
  nama_mitra: { label: 'Nama Mitra' },
  alamat_ktp: { label: 'Alamat KTP', multiline: true },
  alamat_mitra: { label: 'Alamat Mitra', multiline: true },
  posisi_mitra: { label: 'Posisi Mitra', placeholder: 'Pengemudi' },
  mulai_hari: { label: 'Tanggal Mulai (hari)' },
  mulai_bulan: { label: 'Bulan Mulai', placeholder: 'Januari' },
  mulai_tahun: { label: 'Tahun Mulai' },
  akhir_hari: { label: 'Tanggal Akhir (hari)' },
  akhir_bulan: { label: 'Bulan Akhir', placeholder: 'Desember' },
  akhir_tahun: { label: 'Tahun Akhir' },
  periode_akhir: { label: 'Periode Akhir', placeholder: 'saat ini' },
  tanggal_mulai: { label: 'Tanggal Mulai', placeholder: '01 Januari 2024' },
  tanggal_akhir: { label: 'Tanggal Akhir', placeholder: '31 Desember 2025' },
  tanggal_nonaktif: { label: 'Tanggal Non Aktif' },
  tanggal_mulai_kerjasama: { label: 'Mulai Kerjasama', placeholder: '01 Januari 2026' },
  tanggal_berakhir: { label: 'Tanggal Berakhir' },
  tanggal_berlaku: { label: 'Tanggal Berlaku' },
  tanggal_berlaku_mutasi: { label: 'Tanggal Berlaku Mutasi' },
  masa_berlaku_pkwt: { label: 'Masa Berlaku PKWT' },
  area_asal: { label: 'Area Asal' },
  area_baru: { label: 'Area Tujuan' },
  gaji_pokok: { label: 'Gaji Pokok', placeholder: 'Rp5.000.000,-' },
  gaji_terbilang: { label: 'Gaji (terbilang)', placeholder: 'Lima juta rupiah' },
  keperluan: { label: 'Keperluan Surat', multiline: true },
  uraian_tugas: { label: 'Uraian Tugas', multiline: true },
  pasal: { label: 'Pasal yang Dilanggar', placeholder: 'Pasal 24 huruf (g)' },
  pelanggaran: { label: 'Uraian Pelanggaran', multiline: true },
  jenis_sp: { label: 'Jenis SP', placeholder: 'Surat Peringatan Pertama' },
  masa_berlaku: { label: 'Masa Berlaku SP', placeholder: '6 (enam) bulan' },
  kota_surat: { label: 'Kota Surat' },
  tanggal_surat: { label: 'Tanggal Surat' },
  perusahaan: { label: 'Nama Perusahaan' },
  penandatangan_nama: { label: 'Nama Penandatangan' },
  penandatangan_jabatan: { label: 'Jabatan Penandatangan' },
};

/** Field yang otomatis terisi dari data karyawan (autofill di panel). */
export const SURAT_EMPLOYEE_AUTOFILL: Record<string, string> = {
  nama_pekerja: 'fullName',
  nip: 'employeeCode',
  jabatan: 'position',
  penempatan: 'placementArea',
  nomor_ktp: 'nik',
  tempat_lahir: 'birthPlace',
  tanggal_lahir: 'birthDate',
  jenis_kelamin: 'gender',
  alamat: 'domicileAddress',
};

export function nextSuratSequence(
  records: SuratRecord[],
  code: SuratCode,
  year: number
): number {
  const used = records.filter(
    (r) => r.code === code && r.number.endsWith(`/${year}`)
  );
  return used.length + 1;
}

export function filterSuratRecords(
  records: SuratRecord[],
  query: string,
  code: SuratCode | 'Semua'
): SuratRecord[] {
  const q = query.trim().toLowerCase();
  return records.filter((r) => {
    const matchesCode = code === 'Semua' || r.code === code;
    const matchesQuery =
      !q ||
      r.number.toLowerCase().includes(q) ||
      r.subjectName.toLowerCase().includes(q) ||
      (r.employeeCode ?? '').toLowerCase().includes(q);
    return matchesCode && matchesQuery;
  });
}
