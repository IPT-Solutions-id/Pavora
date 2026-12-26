#!/usr/bin/env python3
"""Bangun ulang 10 template surat SWAPRO jadi master bersih ber-placeholder.

Sumber: /opt/data/attachments/web-*.docx (hasil "save" dari surat yang sudah terbit,
jadi masih berisi data pegawai asli). Output: public/templates-surat/<KODE>.docx
dengan tag {nama_tag} untuk docxtemplater.

Prinsip:
  * Label ("Nama Pekerja", "Jabatan", "Dibuat di", ...) dipertahankan.
  * Hanya NILAI yang diganti jadi tag — pakai replace surgical, bukan tulis ulang
    paragraf, supaya tab/format/run tidak hilang.
  * Kalau ada data pribadi asli tersisa, skrip gagal keras.

Pakai:
    python3 scripts/surat-templates/build_templates.py [SRC_DIR] [OUT_DIR]
"""
import os
import re
import sys

import docx

SRC_DEFAULT = "/opt/data/attachments"
OUT_DEFAULT = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "public/templates-surat",
)

FILES = {
    "SKK": "web-24be0dcb40e8f594-SURAT-KETERANGAN-KERJA---KETERANGAN-AKTIF-PKWT.docx",
    "SKPK": "web-a11fb12ae5e537ee-SURAT-KETERANGAN-PENGALAMAN-KERJA---PAKLARING-PKWT.docx",
    "SKPB": "web-c801e34b67355a0e-SURAT-KETERANGAN-PERNAH-BEKERJA---PAKLARING-PKWT.docx",
    "SKN": "web-6cf982bec4220439-SURAT-KETERANGAN-NON-AKTIF-BEKERJA---NON-AKTIF-PKWT.docx",
    "KJS": "web-5250c9963af9c2be-SURAT-KETERANGAN-MASIH-AKTIF-KERJASAMA---KETERANGAN-AKTIF-MITRA.docx",
    "PKK": "web-e2bf178dc75b557a-SURAT-PEMBERITAHUAN-PEMUTUSAN-KERJASAMA-KEMITRAAN---NON-AKTIF-MITRA.docx",
    "BKK": "web-7885ff397a1d27e2-SURAT-KETERANGAN-PENGAKHIRAN-KERJASAMA---PAKLARING-MITRA.docx",
    "ST": "web-177c8e66143ab4fd-SURAT-TUGAS.docx",
    "MUTASI": "web-ffacf72b44d074c9-SK-MUTASI-new.docx",
    "SP": "web-8fd7a5cd417f2014-SP---MASTER.docx",
}

COMPANY_TAGS = [
    ("o", "Swapro International", "{perusahaan}"),
    ("o", "SWAPRO INTERNATIONAL", "{perusahaan}"),
    ("o", "SWAPRO International", "{perusahaan}"),
]

RULES = {
    "SKK": COMPANY_TAGS + [
        ("g", "0205/SKK/SI-HC/X/2026", "{nomor}"),
        ("v", "Nama", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "Jabatan", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Nama Pekerja", "Eriawan Nur Ilyas", "{nama_pekerja}"),
        ("v", "Nomor Induk", "SWA-211118-0", "{nip}"),
        ("v", "Jabatan", "Person In Charge (PIC)", "{jabatan}"),
        ("v", "Penempatan", "Bandung, Jawa Barat", "{penempatan}"),
        ("p", "Adalah benar yang bersangkutan pekerja yang sah",
         "\tAdalah benar yang bersangkutan pekerja yang sah pada PT {perusahaan} yang "
         "ditempatkan bekerja di PT {perusahaan} – Area {penempatan} dengan periode kerja "
         "sejak tanggal {mulai_hari} bulan {mulai_bulan} tahun {mulai_tahun} sampai dengan "
         "{periode_akhir}."),
        ("p", "Surat keterangan kerja ini dibuat untuk persyaratan",
         "\tSurat keterangan kerja ini dibuat untuk {keperluan}. Demikian surat keterangan "
         "ini dibuat dengan sesungguhnya untuk dapat dipergunakan sebagaimana mestinya."),
        ("v", "Dibuat di", "Jakarta Selatan", "{kota_surat}"),
        ("p", "Pada Tanggal", "Pada Tanggal \t: {tanggal_surat}"),
        ("v", "", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "", "Human Capital", "{penandatangan_jabatan}"),
    ],
    "SKPK": COMPANY_TAGS + [
        ("g", "0218/SKPK/SI-HC/XI/2026", "{nomor}"),
        ("v", "Nama", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "Jabatan", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Nama Pekerja", "Iman Suratman", "{nama_pekerja}"),
        ("v", "Nomor Induk", "SWA-030820-1", "{nip}"),
        ("v", "Jabatan", "Person In Charge (PIC)", "{jabatan}"),
        ("v", "Penempatan", "Cilacap, Jawa Tengah", "{penempatan}"),
        ("p", "Adalah benar yang bersangkutan pekerja yang sah",
         "\tAdalah benar yang bersangkutan pekerja yang sah pada PT {perusahaan} yang "
         "ditempatkan bekerja di PT {perusahaan} – Area {penempatan} dengan periode kerja "
         "sejak tanggal {mulai_hari} bulan {mulai_bulan} tahun {mulai_tahun} sampai dengan "
         "tanggal {akhir_hari} bulan {akhir_bulan} tahun {akhir_tahun}."),
        ("p", "Demikian surat keterangan pengalaman kerja ini dibuat",
         "Demikian surat keterangan pengalaman kerja ini dibuat sebagai bentuk surat "
         "rekomendasi dan dapat digunakan sebagaimana mestinya, terimakasih."),
        ("v", "Dibuat di", "Jakarta Selatan", "{kota_surat}"),
        ("p", "Pada Tanggal", "Pada Tanggal \t: {tanggal_surat}"),
        ("v", "", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "", "Human Capital", "{penandatangan_jabatan}"),
    ],
    "SKPB": COMPANY_TAGS + [
        ("g", "0209/SKPB/SI-HC/XI/2026", "{nomor}"),
        ("v", "Nama Pekerja", "Zumrotun Nisairrosyidah", "{nama_pekerja}"),
        ("v", "Nomor Induk", "SWA-010825-10", "{nip}"),
        ("v", "Jabatan", "Person In Charge (PIC)", "{jabatan}"),
        ("p", "Periode Kerja", "Periode Kerja\t\t\t: {tanggal_mulai} s/d {tanggal_akhir}"),
        ("v", "Penempatan", "Area Ponorogo, Jawa Tengah", "{penempatan}"),
        ("v", "", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Dibuat di", "Jakarta Selatan", "{kota_surat}"),
        ("p", "Pada Tanggal", "Pada Tanggal \t: {tanggal_surat}"),
    ],
    "SKN": COMPANY_TAGS + [
        ("g", "0196/SKN/SI-HC/X/2026", "{nomor}"),
        ("v", "Yang bertanda tangan", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Nama", "Taufiq Zduroikhan", "{nama_pekerja}"),
        ("v", "Jabatan", "Person In Charge (PIC)", "{jabatan}"),
        ("v", "NIK", "SWA-220523-1", "{nip}"),
        ("p", "Adalah benar yang bersangkutan pekerja",
         "Adalah benar yang bersangkutan pekerja PT {perusahaan}, yang ditempatkan pada "
         "wilayah {penempatan} dan sudah tidak aktif lagi bekerja pada Perusahaan kami sejak "
         "tanggal {tanggal_nonaktif}."),
        ("v", "Dibuat di", "Jakarta Selatan", "{kota_surat}"),
        ("p", "Pada Tanggal", "Pada Tanggal \t\t: {tanggal_surat}"),
        ("v", "", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "", "Human Capital", "{penandatangan_jabatan}"),
    ],
    "KJS": COMPANY_TAGS + [
        ("p", "/KJS/SI-HC/", "Nomor : {nomor}"),
        ("v", "Nama", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "Jabatan", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Nama", "[Misal Budi]", "{nama_mitra}"),
        ("v", "No. KTP", "[Nomor KTP]", "{nomor_ktp}"),
        ("v", "Alamat KTP", "[Misal Tanjung Barat – Jaksel]", "{alamat_ktp}"),
        ("p", "Adalah benar yang bersangkutan masih aktif kerjasama",
         "\tAdalah benar yang bersangkutan masih aktif kerjasama dengan PT {perusahaan} "
         "terhitung sejak {tanggal_mulai_kerjasama} sampai dengan surat ini dibuat."),
        ("p", "Surat keterangan ini diterbitkan untuk keperluan",
         "\tSurat keterangan ini diterbitkan untuk keperluan {keperluan}."),
        ("v", "Dibuat di", "Jakarta Selatan", "{kota_surat}"),
        ("p", "Pada tanggal", "Pada tanggal\t: {tanggal_surat}"),
        ("v", "", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "", "Human Capital", "{penandatangan_jabatan}"),
    ],
    "BKK": COMPANY_TAGS + [
        ("g", "0000/BKK/SI-HC/I/2026", "{nomor}"),
        ("v", "Nama", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "Jabatan", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Nama", "[Misal Budi]", "{nama_mitra}"),
        ("v", "No. KTP", "[Nomor KTP]", "{nomor_ktp}"),
        ("v", "Posisi", "[Misal Pengemudi]", "{posisi_mitra}"),
        ("v", "Alamat KTP", "[Misal Tanjung Barat – Jaksel]", "{alamat_ktp}"),
        ("p", "Sehubungan dengan berakhirnya masa kontrak kerjasama kemitraan",
         "\tSehubungan dengan berakhirnya masa kontrak kerjasama kemitraan, kami PT "
         "{perusahaan} dengan surat ini memberitahukan bahwa kerjasama kemitraan antara "
         "{nama_mitra} dan PT {perusahaan} akan berakhir secara efektif terhitung mulai "
         "tanggal {tanggal_berakhir}."),
        ("v", "", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Dibuat di", "Jakarta Selatan", "{kota_surat}"),
        ("p", "Pada tanggal", "Pada tanggal\t: {tanggal_surat}"),
    ],
    "PKK": COMPANY_TAGS + [
        ("v", "Nomor", "0000/PKK/SI-HC/I/2026", "{nomor}"),
        ("v", "Saudara", "____________", "{nama_mitra}"),
        ("p", "Nama jalan dan nomor rumah", "{alamat_mitra}"),
        ("p", "Sehubungan dengan hal tersebut",
         "\tSehubungan dengan hal tersebut, melalui surat ini kami memberitahukan bahwa kami "
         "memutuskan untuk mengakhiri kontrak kerjasama dengan {nama_mitra}, yang akan berlaku "
         "efektif terhitung sejak tanggal {tanggal_berakhir}."),
        ("v", "", "Fathur Fachmi Ali", "{penandatangan_nama}"),
        ("v", "", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Dibuat di", "Jakarta Selatan", "{kota_surat}"),
        ("p", "Pada tanggal", "Pada tanggal\t: {tanggal_surat}"),
    ],
    "ST": COMPANY_TAGS + [
        ("g", "0425/ST/SI-DOP/X/2026", "{nomor}"),
        ("v", "atas nama Direktur Operasional", "Direktur Operasional",
         "{penandatangan_jabatan}"),
        ("v", "Nama", "Reja Romanda", "{nama_pekerja}"),
        ("v", "NIK", "SWA-120626-1", "{nip}"),
        ("v", "Jabatan", "Person In Charge (PIC)", "{jabatan}"),
        ("v", "Nomor KTP", "1401062601980004", "{nomor_ktp}"),
        ("p", "Tempat / tanggal lahir",
         "Tempat / tanggal lahir\t:\t{tempat_lahir}, {tanggal_lahir}"),
        ("p", "Jenis Kelamin", "Jenis Kelamin\t\t:\t{jenis_kelamin}"),
        ("v", "Alamat", "Perumahan Pandau Indah A.22, Rt.004/Rw.009, Kel/Desa. Pandau Jaya,",
         "{alamat}"),
        ("del", "Kec. Siak Hulu, Kampar, Riau"),
        ("p", "Adalah benar karyawan",
         "\tAdalah benar karyawan PT {perusahaan} yang kami tugaskan untuk mewakili "
         "perusahaan dalam hal {uraian_tugas}"),
        ("p", "Surat Tugas ini berlaku untuk tanggal",
         "\tSurat Tugas ini berlaku untuk tanggal {tanggal_berlaku}."),
        ("v", "Jakarta,", "19 Oktober 2026", "{tanggal_surat}"),
        ("g", "Jakarta, ", "{kota_surat}, "),
        ("p", "Farid Usman", "{penandatangan_nama}\t\t\t\t\t\t\t\t{nama_pekerja}"),
        ("p", "Direktur Operasional",
         "{penandatangan_jabatan}\t\t\t\t\t\t\t\t{jabatan}"),
    ],
    "MUTASI": COMPANY_TAGS + [
        ("g", "0406/Mutasi/SI-DOP/X/2026", "{nomor}"),
        ("v", "Nama", "Rizky Jessicha Masrie", "{nama_pekerja}"),
        ("p", "Tempat / tanggal lahir",
         "Tempat / tanggal lahir\t:\t{tempat_lahir}, {tanggal_lahir}"),
        ("p", "Alamat", "Alamat\t\t\t:\t{alamat}"),
        ("del", "DKI Jakarta"),
        ("p", "Adalah benar karyawan PT.",
         "Adalah benar karyawan PT. {perusahaan} yang di tempatkan di Area {area_asal}, yang "
         "akan dimutasikan sebagai berikut :"),
        ("p", "Area \t", "Area \t\t\t:  {area_baru}"),
        ("p", "Jabatan\t", "Jabatan\t\t\t:  {jabatan}"),
        ("p", "Tanggal berlaku mutasi",
         "Tanggal berlaku mutasi\t:\t{tanggal_berlaku_mutasi}"),
        ("p", "Masa berlaku PKWT", "Masa berlaku PKWT\t:\t{masa_berlaku_pkwt}"),
        ("p", "Perubahan Penghasilan",
         "Perubahan Penghasilan\t:\t1. Gaji Pokok: {gaji_pokok}"),
        ("p", "(Lima juta Tujuh Ratus", "({gaji_terbilang})"),
        ("del", "Delapan Ratus Tujuh Puluh Enam Ribu)"),
        ("v", "Jakarta,", "01 Oktober 2026", "{tanggal_surat}"),
        ("g", "Jakarta, ", "{kota_surat}, "),
        ("p", "Farid Usman", "{penandatangan_nama}\t\t\t\t\t\t\t\t\t{nama_pekerja}"),
        ("p", "Direktur Operasional",
         "{penandatangan_jabatan}\t\t\t\t\t\t\t\t\t{jabatan}"),
    ],
    "SP": COMPANY_TAGS + [
        ("g", "0208/SP-1/SI-HC/XI/2026", "{nomor}"),
        ("v", "memberitahukan kepada", "Human Capital", "{penandatangan_jabatan}"),
        ("v", "Nama", "Muhammad Hajar Haitami", "{nama_pekerja}"),
        ("v", "NIK", "SWA-100426-0", "{nip}"),
        ("v", "Jabatan", "Person In Charge (PIC)", "{jabatan}"),
        ("v", "Unit Kerja", "Tebing Tinggi, Sumatera", "{unit_kerja}"),
        ("v", "melanggar", "Pasal 24 huruf (g)", "{pasal}"),
        ("p", "Tidak cakap dalam bekerja", '"{pelanggaran}"'),
        ("v", "Mengingat bahwa Peraturan Perusahaan", "Surat Peringatan Pertama", "{jenis_sp}"),
        ("v", "Surat Peringatan ini mulai berlaku", "6 (enam) bulan", "{masa_berlaku}"),
        ("v", "Jakarta,", "03 November 2026", "{tanggal_surat}"),
        ("g", "Jakarta, ", "{kota_surat}, "),
        ("p", "Fathur Fachmi Ali", "            {penandatangan_nama}"),
        ("p", "Human Capital Div. Head", "      {penandatangan_jabatan}"),
        ("o", "Muhammad Hajar Haitami", "{nama_pekerja}"),
    ],
}


def strip_unused_wdp(path):
    """Buang media/hdphoto*.wdp yang tidak direferensikan document.xml (artefak Word lama)."""
    import re as _re
    import zipfile

    with zipfile.ZipFile(path) as z:
        entries = {n: z.read(n) for n in z.namelist()}

    doc_xml = entries.get("word/document.xml", b"").decode("utf-8", "replace")
    if "hdphoto" in doc_xml:
        return  # masih dipakai, jangan sentuh

    if not any(n.lower().endswith(".wdp") for n in entries):
        return

    entries = {n: v for n, v in entries.items() if not n.lower().endswith(".wdp")}

    for name in list(entries):
        if not name.endswith(".rels"):
            continue
        xml = entries[name].decode("utf-8", "replace")
        if "hdphoto" not in xml and ".wdp" not in xml.lower():
            continue
        xml = _re.sub(r'<Relationship[^>]*hdphoto[^>]*/>', "", xml)
        xml = _re.sub(r'<Relationship[^>]*\.wdp"[^>]*/>', "", xml, flags=_re.I)
        entries[name] = xml.encode("utf-8")

    ct = entries.get("[Content_Types].xml", b"").decode("utf-8", "replace")
    ct = _re.sub(r'<Default Extension="wdp"[^>]*/>', "", ct)
    entries["[Content_Types].xml"] = ct.encode("utf-8")

    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in entries.items():
            z.writestr(name, data)


def iter_paragraphs(doc):
    for p in doc.paragraphs:
        yield p
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    yield p


def delete_paragraph(paragraph):
    el = paragraph._element
    el.getparent().remove(el)


def set_paragraph_text(paragraph, text):
    """Ganti teks paragraf tanpa menghapus run yang berisi gambar/anchor (tanda tangan)."""
    from docx.oxml.ns import qn

    runs = list(paragraph.runs)
    if not runs:
        paragraph.add_run(text)
        return
    drawings = [r for r in runs if r._element.findall(".//" + qn("w:drawing"))]
    targets = [r for r in runs if r not in drawings]
    if not targets:
        # paragraf cuma berisi gambar: sisipkan run teks baru di depan
        new_run = paragraph.add_run(text)
        new_run._element.getparent().remove(new_run._element)
        paragraph._p.insert(0, new_run._element)
        return
    for extra in targets[1:]:
        extra._element.getparent().remove(extra._element)
    targets[0].text = text


def replace_in_paragraph(paragraph, old, new):
    """Ganti `old` -> `new` dalam paragraf, run lain tetap utuh."""
    runs = paragraph.runs
    texts = [r.text for r in runs]
    full = "".join(texts)
    idx = full.find(old)
    if idx < 0:
        return False
    start, end = idx, idx + len(old)
    spans = []
    pos = 0
    for i, t in enumerate(texts):
        spans.append((pos, pos + len(t), i))
        pos += len(t)
    first = last = None
    for s, e, i in spans:
        if first is None and s <= start < e:
            first = i
        if s < end <= e:
            last = i
    if first is None:
        first = next(i for s, e, i in spans if e > start)
    if last is None:
        last = first
    for s, e, i in spans:
        t = texts[i]
        if first == last == i:
            runs[i].text = t[: start - s] + new + t[end - s :]
        elif i == first:
            runs[i].text = t[: start - s] + new
        elif i == last:
            runs[i].text = t[end - s :]
        elif s >= start and e <= end:
            runs[i].text = ""
    return True


def op_global(doc, old, new, required=True):
    hits = 0
    for p in iter_paragraphs(doc):
        guard = 0
        while old in p.text and guard < 10:
            guard += 1
            if not replace_in_paragraph(p, old, new):
                break
            hits += 1
    if hits == 0 and required:
        raise SystemExit(f"  !! global '{old}' tidak ketemu")
    return hits


def op_value(doc, hint, old, new):
    hits = 0
    for p in iter_paragraphs(doc):
        if hint and hint not in p.text:
            continue
        if old not in p.text:
            continue
        if replace_in_paragraph(p, old, new):
            hits += 1
    if hits == 0:
        raise SystemExit(f"  !! value '{old}' (hint '{hint}') tidak ketemu")
    return hits


def op_para(doc, needle, new):
    hits = [p for p in iter_paragraphs(doc) if needle in p.text]
    if len(hits) != 1:
        raise SystemExit(f"  !! para '{needle}' cocok {len(hits)} (harus 1)")
    set_paragraph_text(hits[0], new)
    return 1


def op_delete(doc, needle):
    paras = list(iter_paragraphs(doc))
    # 1) coba cocok persis (setelah trim) supaya tidak salah sasaran ke baris lain
    exact = [p for p in paras if p.text.strip() == needle.strip()]
    if len(exact) == 1:
        delete_paragraph(exact[0])
        return 1
    hits = [p for p in paras if needle in p.text]
    if len(hits) != 1:
        raise SystemExit(f"  !! del '{needle}' cocok {len(hits)} (harus 1)")
    delete_paragraph(hits[0])
    return 1


FORBIDDEN = [
    "Eriawan", "Iman Suratman", "Zumrotun", "Taufiq", "Reja Romanda",
    "Rizky Jessicha", "Muhammad Hajar", "Fathur", "Farid Usman",
    "SWA-", "1401062601980004", "3174", "Pandau Jaya", "Jembatan",
    "Pensiunan,", "Tebing Tinggi", "Cilacap", "Ponorogo", "Malang", "Depok",
]


def full_text(doc):
    return "\n".join(p.text for p in iter_paragraphs(doc))


def main():
    src_dir = sys.argv[1] if len(sys.argv) > 1 else SRC_DEFAULT
    out_dir = sys.argv[2] if len(sys.argv) > 2 else OUT_DEFAULT
    os.makedirs(out_dir, exist_ok=True)

    for code, filename in FILES.items():
        src = os.path.join(src_dir, filename)
        dst = os.path.join(out_dir, f"{code}.docx")
        doc = docx.Document(src)
        n = 0
        for rule in RULES[code]:
            kind = rule[0]
            if kind == "g":
                n += op_global(doc, rule[1], rule[2])
            elif kind == "o":
                n += op_global(doc, rule[1], rule[2], required=False)
            elif kind == "v":
                n += op_value(doc, rule[1], rule[2], rule[3])
            elif kind == "p":
                n += op_para(doc, rule[1], rule[2])
            elif kind == "del":
                n += op_delete(doc, rule[1])

        text = full_text(doc)
        bad = [b for b in FORBIDDEN if b in text]
        if bad:
            ctx = [p.text for p in iter_paragraphs(doc) if any(b in p.text for b in bad)]
            raise SystemExit(f"  !! {code}: PII tersisa {bad} -> {ctx[:3]}")
        if "{" not in text:
            raise SystemExit(f"  !! {code}: tidak ada tag")

        doc.save(dst)
        strip_unused_wdp(dst)
        tags = sorted(set(re.findall(r"\{[a-z_]+\}", text)))
        print(f"[{code}] ok · {len(tags)} tag · {n} operasi · {tags}")

    print("selesai:", out_dir)


if __name__ == "__main__":
    main()
