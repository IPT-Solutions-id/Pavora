// Verifikasi semua template surat bisa dirender docxtemplater + bebas PII.
// Jalankan: npx tsx --test src/utils/suratTemplate.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { buildSuratNumber, formatSuratDate, toRomanMonth, splitIsoDateParts } from '../data/suratData';

const TEMPLATE_DIR = path.resolve(process.cwd(), 'public/templates-surat');

const SAMPLE: Record<string, Record<string, string>> = {
  SKK: {
    nama_pekerja: 'Budi Santoso', nip: 'SWA-000000-0', jabatan: 'Staff Admin',
    penempatan: 'Jakarta Selatan', mulai_hari: '01', mulai_bulan: 'Januari',
    mulai_tahun: '2024', periode_akhir: 'saat ini', keperluan: 'keperluan pribadi',
  },
  SKPK: {
    nama_pekerja: 'Budi Santoso', nip: 'SWA-000000-0', jabatan: 'Staff Admin',
    penempatan: 'Jakarta Selatan', mulai_hari: '01', mulai_bulan: 'Januari',
    mulai_tahun: '2020', akhir_hari: '31', akhir_bulan: 'Desember', akhir_tahun: '2025',
  },
  SKPB: {
    nama_pekerja: 'Budi Santoso', nip: 'SWA-000000-0', jabatan: 'Staff Admin',
    penempatan: 'Area Jakarta', tanggal_mulai: '01 Januari 2024',
    tanggal_akhir: '31 Desember 2025',
  },
  SKN: {
    nama_pekerja: 'Budi Santoso', nip: 'SWA-000000-0', jabatan: 'Staff Admin',
    penempatan: 'Jakarta', tanggal_nonaktif: '30 September 2026',
  },
  KJS: {
    nama_mitra: 'Mitra Contoh', nomor_ktp: '3174000000000001',
    alamat_ktp: 'Jakarta Selatan', tanggal_mulai_kerjasama: '01 Januari 2026',
    keperluan: 'syarat pengajuan Kartu Pekerja Jakarta (KPJ)',
  },
  BKK: {
    nama_mitra: 'Mitra Contoh', nomor_ktp: '3174000000000001',
    posisi_mitra: 'Pengemudi', alamat_ktp: 'Jakarta Selatan',
    tanggal_berakhir: '30 Januari 2026',
  },
  PKK: {
    nama_mitra: 'Mitra Contoh', alamat_mitra: 'Jl. Contoh No. 1, Jakarta Selatan',
    tanggal_berakhir: '30 Januari 2026',
  },
  ST: {
    nama_pekerja: 'Budi Santoso', nip: 'SWA-000000-0', jabatan: 'PIC',
    nomor_ktp: '3174000000000001', tempat_lahir: 'Jakarta',
    tanggal_lahir: '01 Januari 1995', jenis_kelamin: 'Laki-Laki',
    alamat: 'Jl. Contoh No. 1', uraian_tugas: 'mewakili perusahaan dalam rapat klien',
    tanggal_berlaku: '20 Oktober 2026',
  },
  MUTASI: {
    nama_pekerja: 'Budi Santoso', tempat_lahir: 'Jakarta',
    tanggal_lahir: '01 Januari 1995', alamat: 'Jl. Contoh No. 1',
    area_asal: 'Depok', area_baru: 'DKI Jakarta', jabatan: 'PIC Implan',
    tanggal_berlaku_mutasi: '23 September 2026', masa_berlaku_pkwt: '09 November 2026',
    gaji_pokok: 'Rp5.000.000,-', gaji_terbilang: 'Lima juta',
  },
  SP: {
    nama_pekerja: 'Budi Santoso', nip: 'SWA-000000-0', jabatan: 'PIC',
    unit_kerja: 'Jakarta', pasal: 'Pasal 24 huruf (g)',
    pelanggaran: 'Tidak cakap dalam bekerja', jenis_sp: 'Surat Peringatan Pertama',
    masa_berlaku: '6 (enam) bulan',
  },
};

const COMMON = {
  nomor: '0001/SKK/SI-HC/I/2026',
  perusahaan: 'Swapro International',
  penandatangan_nama: 'Fathur Fachmi Ali',
  penandatangan_jabatan: 'Human Capital',
  kota_surat: 'Jakarta Selatan',
  tanggal_surat: '26 Desember 2026',
};

const PII = [
  'Eriawan', 'Iman Suratman', 'Zumrotun', 'Taufiq', 'Reja Romanda',
  'Rizky Jessicha', 'Muhammad Hajar', 'Fathur Fachmi', 'Farid Usman',
  'SWA-', '1401062601980004',
];

function readDocXml(buf: Buffer): string {
  return buf.toString('utf8');
}

test('semua template surat ada, dirender docxtemplater, dan bebas PII', () => {
  const codes = fs.readdirSync(TEMPLATE_DIR).filter((f) => f.endsWith('.docx'));
  assert.deepEqual(
    codes.map((f) => f.replace('.docx', '')).sort(),
    Object.keys(SAMPLE).sort()
  );

  for (const code of Object.keys(SAMPLE)) {
    const file = path.join(TEMPLATE_DIR, `${code}.docx`);
    const raw = fs.readFileSync(file);

    // 1. tidak ada PII asli yang tersisa di template mentah
    const zip = new PizZip(raw);
    const xml = zip.file('word/document.xml')!.asText();
    for (const bad of PII) {
      assert.ok(!xml.includes(bad), `${code}: PII tersisa "${bad}"`);
    }
    assert.ok(xml.includes('{perusahaan}'), `${code}: tag {perusahaan} hilang`);

    // 2. bisa dirender
    const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true });
    doc.render({ ...COMMON, ...SAMPLE[code] });
    const out = doc.getZip().generate({ type: 'nodebuffer' });
    assert.ok(out.length > 50_000, `${code}: hasil render terlalu kecil`);
    assert.equal(out.slice(0, 2).toString(), 'PK', `${code}: bukan docx valid`);

    // 3. tidak ada sisa tag {..} setelah render
    const outXml = readDocXml(out);
    assert.ok(!/\{[a-z_]+\}/.test(outXml), `${code}: tag belum terisi`);
    assert.ok(outXml.includes(SAMPLE[code].nama_pekerja ?? SAMPLE[code].nama_mitra));
  }
});

test('template surat tidak menggantung di direktori public/assets (satu sumber aset)', () => {
  // Aset kop/footer ada, dipakai buat render PDF nanti.
  for (const asset of ['kop-swapro.png', 'footer-swapro.jpg']) {
    const p = path.resolve(process.cwd(), 'public/assets/surat', asset);
    assert.ok(fs.existsSync(p), `aset hilang: ${asset}`);
    assert.ok(fs.statSync(p).size > 1000);
  }
});

test('template menyertakan gambar tanda tangan, kop, dan footer (bukan teks saja)', () => {
  const required = ['SKK', 'SKPK', 'SKPB', 'SKN', 'KJS', 'BKK', 'PKK', 'ST', 'MUTASI', 'SP'];
  for (const code of required) {
    const raw = fs.readFileSync(path.join(TEMPLATE_DIR, `${code}.docx`));
    const zip = new PizZip(raw);
    const docXml = zip.file('word/document.xml')!.asText();
    const header = zip.file('word/header1.xml')?.asText() ?? '';
    const footer = zip.file('word/footer1.xml')?.asText() ?? '';

    // kop di header + footer gradient harus ada image embed
    assert.match(header, /r:embed=/, `${code}: header kehilangan kop`);
    assert.match(footer, /r:embed=/, `${code}: footer kehilangan strip`);
    // tanda tangan (anchor atau inline drawing) minimal 1 di body
    assert.match(docXml, /<wp:(anchor|inline)/, `${code}: gambar tanda tangan hilang`);
    // tidak ada sisa wdp
    assert.ok(
      !Object.keys(zip.files).some((f) => f.toLowerCase().endsWith('.wdp')),
      `${code}: masih ada hdphoto .wdp`
    );
  }
});

test('nomor surat & tanggal mengikuti format dokumen asli', () => {
  assert.equal(toRomanMonth(11), 'XII');
  assert.equal(
    buildSuratNumber({ sequence: 1, documentCode: 'SKK', department: 'SI-HC', date: new Date('2026-12-26') }),
    '0001/SKK/SI-HC/XII/2026'
  );
  assert.equal(formatSuratDate(new Date('2026-12-26')), '26 Desember 2026');
  assert.deepEqual(splitIsoDateParts('2023-03-15'), { hari: '15', bulan: 'Maret', tahun: '2023' });
});
