# Template Surat HR (PEVORA)

10 template surat resmi SWAPRO dalam format `.docx` ber-tag `{...}` yang dirender
di klien dengan `docxtemplater` + `pizzip`.

## Sumber

Template dibangun dari 10 dokumen contoh (`/opt/data/attachments/web-*.docx`) yang
masih berisi data pegawai asli. Skrip `scripts/surat-templates/build_templates.py`
mengganti nilai pribadi dengan tag, membuang artefak `hdphoto1.wdp`, lalu gagal keras
kalau masih ada PII (`FORBIDDEN` list). Kop surat + footer gradient ikut dibawa dari
header/footer tiap docx.

Jalankan ulang (kalau ada dokumen contoh baru):

```bash
python3 scripts/surat-templates/build_templates.py
```

## Katalog

| Kode | Judul | No. kode | Divisi | TTD |
|---|---|---|---|---|
| SKK | Surat Keterangan Kerja | SKK | SI-HC | HC |
| SKPK | Surat Keterangan Pengalaman Kerja | SKPK | SI-HC | HC |
| SKPB | Surat Keterangan Pernah Bekerja | SKPB | SI-HC | HC |
| SKN | Surat Keterangan Non Aktif Bekerja | SKN | SI-HC | HC |
| KJS | Surat Keterangan Masih Aktif Kerjasama | KJS | SI-HC | HC |
| BKK | Surat Keterangan Berakhirnya Kerjasama Kemitraan | BKK | SI-HC | HC |
| PKK | Surat Pemberitahuan Pemutusan Kerjasama Kemitraan | PKK | SI-HC | HC |
| ST | Surat Tugas | ST | SI-DOP | Dirut |
| MUTASI | Surat Keputusan Mutasi | Mutasi | SI-DOP | Dirut |
| SP | Surat Peringatan | SP-1 | SI-HC | HC |

Definisi terpusat di `src/data/suratData.ts` (`SURAT_TEMPLATES`, `SURAT_FIELD_META`,
`SURAT_EMPLOYEE_AUTOFILL`).

## Penomoran

`{seq4}/{kode}/{divisi}/{bulan Romawi}/{tahun}` — lihat `buildSuratNumber()`.
Urutan dihitung per jenis per tahun dari `suratRecords` (store).

## Alur di app

1. Master Admin / Admin → menu **Surat HR** (`SuratPanel`).
2. Pilih jenis surat + pilih karyawan (autofill nama, NIP, jabatan, NIK, alamat,
   tanggal mulai dari `joinDate`).
3. `issueSurat()` di `useWorkspaceStore`: validasi field wajib, nomor otomatis,
   simpan ke `suratRecords` + audit log.
4. `downloadSuratDocx()` (`src/utils/suratDocxGenerator.ts`): fetch template dari
   `/templates-surat/<KODE>.docx`, render `docxtemplater`, unduh `.docx`.
5. Arsip surat bisa diunduh ulang (nilai tag tersimpan di record).

## Catatan

- Field `perusahaan` diisi dari `settings.companyName` (prefix `PT` dibuang).
- Penandatangan HC diambil dari `settings.pkwtSignatoryName`, Dirut hardcode
  `Farid Usman, S.Psi` (ganti di `SuratPanel.handleIssue` kalau perlu).
- Template mitra (KJS/BKK/PKK) diisi manual — belum ada entity Mitra di store.
- `public/assets/surat/` menahan kop + footer sebagai referensi; template docx
  membawa salinannya sendiri.
