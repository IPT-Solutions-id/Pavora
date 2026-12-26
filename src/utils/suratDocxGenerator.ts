// Render template surat (.docx ber-tag {..}) jadi dokumen siap simpan/kirim.
// Browser: fetch template dari /templates-surat/<KODE>.docx, render docxtemplater,
// lalu download sebagai .docx.
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import type { SuratCode } from '../data/suratData';

const templateCache = new Map<SuratCode, ArrayBuffer>();

export async function loadSuratTemplate(code: SuratCode): Promise<ArrayBuffer> {
  const cached = templateCache.get(code);
  if (cached) return cached;
  const res = await fetch(`/templates-surat/${code}.docx`);
  if (!res.ok) {
    throw new Error(`Template surat ${code} gagal dimuat (${res.status}).`);
  }
  const buf = await res.arrayBuffer();
  templateCache.set(code, buf);
  return buf;
}

export function renderSuratDocx(
  template: ArrayBuffer,
  values: Record<string, string>
): Uint8Array {
  const zip = new PizZip(template);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: (part) => {
      // Tag yang tidak keisi jadi string kosong, bukan "(undefined)".
      if (part.module === 'loop') return [];
      return '';
    },
  });
  doc.render(values);
  return doc.getZip().generate({ type: 'uint8array' });
}

export async function buildSuratDocx(
  code: SuratCode,
  values: Record<string, string>
): Promise<Uint8Array> {
  const template = await loadSuratTemplate(code);
  return renderSuratDocx(template, values);
}

export function buildSuratFilename(code: SuratCode, subjectName: string): string {
  const safeName = subjectName
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${code}_${safeName || 'surat'}.docx`;
}

export async function downloadSuratDocx(
  code: SuratCode,
  subjectName: string,
  values: Record<string, string>
): Promise<void> {
  const bytes = await buildSuratDocx(code, values);
  const blob = new Blob([bytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildSuratFilename(code, subjectName);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
