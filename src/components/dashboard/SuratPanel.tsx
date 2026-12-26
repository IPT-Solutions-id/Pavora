import React, { useMemo, useState } from 'react';
import {
  Download,
  FileText,
  PenLine,
  Search,
  Trash2,
} from 'lucide-react';
import {
  EmployeeRecord,
  SystemSettingsConfig,
} from '../../data/masterAdminData';
import {
  SURAT_EMPLOYEE_AUTOFILL,
  SURAT_FIELD_META,
  SURAT_TEMPLATES,
  SuratCode,
  SuratRecord,
  SuratTemplateDef,
  filterSuratRecords,
  formatSuratDate,
  splitIsoDateParts,
} from '../../data/suratData';
import { downloadSuratDocx } from '../../utils/suratDocxGenerator';
import { useConfirm, useToast } from '../shared/FeedbackProvider';

interface SuratPanelProps {
  records: SuratRecord[];
  employees: EmployeeRecord[];
  settings: SystemSettingsConfig;
  onIssue: (input: {
    code: SuratCode;
    subjectName: string;
    subjectRefId?: string;
    employeeCode?: string;
    values: Record<string, string>;
    tanggal?: string;
  }) => { ok: boolean; record?: SuratRecord; error?: string };
  onDelete: (id: string) => void;
}

export const SuratPanel: React.FC<SuratPanelProps> = ({
  records,
  employees,
  settings,
  onIssue,
  onDelete,
}) => {
  const confirm = useConfirm();
  const toast = useToast();

  const [selectedCode, setSelectedCode] = useState<SuratCode>('SKK');
  const [query, setQuery] = useState('');
  const [filterCode, setFilterCode] = useState<SuratCode | 'Semua'>('Semua');
  const [values, setValues] = useState<Record<string, string>>({});
  const [subjectEmployeeId, setSubjectEmployeeId] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const template = useMemo(
    () => SURAT_TEMPLATES.find((t) => t.code === selectedCode) as SuratTemplateDef,
    [selectedCode]
  );
  const visibleRecords = useMemo(
    () => filterSuratRecords(records, query, filterCode),
    [records, query, filterCode]
  );

  const updateField = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (formError) setFormError(null);
  };

  const applyEmployee = (employeeId: string) => {
    setSubjectEmployeeId(employeeId);
    const emp = employees.find((e) => e.id === employeeId);
    if (!emp) {
      setSubjectName('');
      return;
    }
    setSubjectName(emp.fullName);
    setValues((prev) => {
      const next = { ...prev };
      for (const [tag, prop] of Object.entries(SURAT_EMPLOYEE_AUTOFILL)) {
        const raw = (emp as unknown as Record<string, unknown>)[prop];
        if (typeof raw === 'string' && raw.trim()) next[tag] = raw.trim();
      }
      // Turunkan komponen tanggal dari joinDate / contractEndDate / resignDate.
      if (emp.joinDate) {
        const parts = splitIsoDateParts(emp.joinDate);
        if (parts.hari) {
          next.mulai_hari = parts.hari;
          next.mulai_bulan = parts.bulan;
          next.mulai_tahun = parts.tahun;
          next.tanggal_mulai = `${parts.hari} ${parts.bulan} ${parts.tahun}`;
        }
      }
      if (emp.contractEndDate) {
        const parts = splitIsoDateParts(emp.contractEndDate);
        if (parts.hari) {
          next.akhir_hari = parts.hari;
          next.akhir_bulan = parts.bulan;
          next.akhir_tahun = parts.tahun;
          next.tanggal_akhir = `${parts.hari} ${parts.bulan} ${parts.tahun}`;
          next.masa_berlaku_pkwt = `${parts.hari} ${parts.bulan} ${parts.tahun}`;
        }
      }
      if (emp.resignDate) {
        const parts = splitIsoDateParts(emp.resignDate);
        if (parts.hari) {
          next.tanggal_nonaktif = `${parts.hari} ${parts.bulan} ${parts.tahun}`;
          next.tanggal_berakhir = `${parts.hari} ${parts.bulan} ${parts.tahun}`;
        }
      }
      return next;
    });
  };

  const selectTemplate = (code: SuratCode) => {
    setSelectedCode(code);
    setFormError(null);
    setValues((prev) => prev);
  };

  const handleIssue = async () => {
    setFormError(null);
    if (!subjectName.trim()) {
      setFormError('Pilih karyawan dulu (atau isi nama subjek surat).');
      return;
    }
    setBusy(true);
    try {
      const fullValues: Record<string, string> = {
        perusahaan: settings.companyName.replace(/^PT\s+/i, ''),
        kota_surat: settings.headquartersAddress?.split(',').pop()?.trim() || 'Jakarta Selatan',
        tanggal_surat: formatSuratDate(new Date()),
        penandatangan_nama:
          template.signer === 'dirut'
            ? 'Farid Usman, S.Psi'
            : settings.pkwtSignatoryName || 'Fathur Fachmi Ali',
        penandatangan_jabatan:
          template.signer === 'dirut'
            ? 'Direktur Operasional'
            : 'Human Capital',
        ...values,
      };

      const result = onIssue({
        code: selectedCode,
        subjectName: subjectName.trim(),
        subjectRefId: subjectEmployeeId || undefined,
        employeeCode:
          employees.find((e) => e.id === subjectEmployeeId)?.employeeCode ?? undefined,
        values: fullValues,
      });

      if (!result.ok || !result.record) {
        setFormError(result.error ?? 'Surat gagal diterbitkan.');
        return;
      }

      await downloadSuratDocx(selectedCode, subjectName, result.record.values);
      toast.success(`Surat ${result.record.number} berhasil dibuat.`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal membuat dokumen surat.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRedownload = async (record: SuratRecord) => {
    try {
      await downloadSuratDocx(record.code, record.subjectName, record.values);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengunduh ulang surat.'
      );
    }
  };

  const handleDelete = async (record: SuratRecord) => {
    const ok = await confirm({
      title: 'Hapus catatan surat?',
      message: `Catatan ${record.number} untuk ${record.subjectName} akan dihapus dari daftar. Nomor surat berikutnya akan memakai urutan yang sama.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    onDelete(record.id);
    toast.success('Catatan surat dihapus.');
  };

  return (
    <div className="space-y-4">
      <section className="bg-white border border-[#E2E8F0] rounded-[6px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#102B69]">
                Penerbitan Surat HR
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                10 template surat resmi (PKWT, mitra, surat tugas, mutasi, surat peringatan)
                lengkap dengan kop dan penomoran otomatis.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#1468E8] bg-[#EAF2FF] px-2.5 py-1 rounded-[4px] whitespace-nowrap">
              {SURAT_TEMPLATES.length} template
            </span>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide mb-2">
              Jenis surat
            </p>
            {SURAT_TEMPLATES.map((tpl) => {
              const active = tpl.code === selectedCode;
              return (
                <button
                  key={tpl.code}
                  type="button"
                  onClick={() => selectTemplate(tpl.code)}
                  className={`w-full text-left px-3 py-2.5 rounded-[4px] border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1468E8] bg-[#EAF2FF]'
                      : 'border-[#E2E8F0] hover:border-[#1468E8]/40 hover:bg-[#F5F7FA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold ${
                        active ? 'text-[#102B69]' : 'text-[#172033]'
                      }`}
                    >
                      {tpl.title}
                    </span>
                    <span className="text-[10px] font-mono text-[#64748B]">
                      {tpl.code}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5 leading-snug">
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="surat-subject"
                  className="block text-xs font-semibold text-[#172033] mb-1"
                >
                  Subjek surat (karyawan)
                </label>
                <select
                  id="surat-subject"
                  value={subjectEmployeeId}
                  onChange={(e) => applyEmployee(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-[4px] text-[#172033] focus:outline-none focus:border-[#1468E8]"
                >
                  <option value="">— pilih karyawan —</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} · {emp.employeeCode}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#64748B] mt-1">
                  Data karyawan mengisi otomatis nama, NIP, jabatan, NIK, alamat.
                </p>
              </div>

              <div>
                <label
                  htmlFor="surat-subject-name"
                  className="block text-xs font-semibold text-[#172033] mb-1"
                >
                  Nama subjek (bisa diedit manual)
                </label>
                <input
                  id="surat-subject-name"
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Nama penerima surat"
                  className="w-full px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-[4px] text-[#172033] focus:outline-none focus:border-[#1468E8]"
                />
                {template.subject === 'mitra' && (
                  <p className="text-[11px] text-[#B45309] mt-1">
                    Template mitra: isi manual data mitra (nama, KTP, alamat) di bawah.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {template.requiredFields.map((field) => {
                const meta = SURAT_FIELD_META[field] ?? { label: field };
                const inputId = `surat-field-${field}`;
                return (
                  <div
                    key={field}
                    className={meta.multiline ? 'sm:col-span-2' : undefined}
                  >
                    <label
                      htmlFor={inputId}
                      className="block text-xs font-semibold text-[#172033] mb-1"
                    >
                      {meta.label}
                    </label>
                    {meta.multiline ? (
                      <textarea
                        id={inputId}
                        rows={2}
                        value={values[field] ?? ''}
                        placeholder={meta.placeholder}
                        onChange={(e) => updateField(field, e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-[4px] text-[#172033] focus:outline-none focus:border-[#1468E8]"
                      />
                    ) : (
                      <input
                        id={inputId}
                        type="text"
                        value={values[field] ?? ''}
                        placeholder={meta.placeholder}
                        onChange={(e) => updateField(field, e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-[4px] text-[#172033] focus:outline-none focus:border-[#1468E8]"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {formError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#DC3545] bg-[#FDECEC] border border-[#F5C2C7] rounded-[4px] px-3 py-2"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleIssue}
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1468E8] hover:bg-[#102B69] rounded-[4px] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busy ? 'Membuat dokumen...' : 'Terbitkan & unduh .docx'}</span>
              </button>
              <p className="text-[11px] text-[#64748B]">
                Nomor surat dibuat otomatis: urut / kode / divisi / bulan Romawi / tahun.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white border border-[#E2E8F0] rounded-[6px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#102B69]">Arsip Surat</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {records.length} surat tercatat · bisa diunduh ulang kapan saja.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor atau nama..."
                aria-label="Cari arsip surat"
                className="pl-9 pr-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-[4px] text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1468E8] w-52"
              />
            </div>
            <select
              value={filterCode}
              onChange={(e) => setFilterCode(e.target.value as SuratCode | 'Semua')}
              aria-label="Filter jenis surat"
              className="px-2.5 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-[4px] text-[#172033] focus:outline-none focus:border-[#1468E8]"
            >
              <option value="Semua">Semua jenis</option>
              {SURAT_TEMPLATES.map((tpl) => (
                <option key={tpl.code} value={tpl.code}>
                  {tpl.code} — {tpl.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleRecords.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <FileText className="w-8 h-8 text-[#CBD5E1] mx-auto" aria-hidden="true" />
            <p className="text-xs text-[#64748B] mt-2">
              Belum ada surat. Terbitkan dari formulir di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F5F7FA]">
                  <th scope="col" className="py-3 px-6 text-xs font-semibold text-[#64748B]">
                    Nomor Surat
                  </th>
                  <th scope="col" className="py-3 px-4 text-xs font-semibold text-[#64748B]">
                    Jenis
                  </th>
                  <th scope="col" className="py-3 px-4 text-xs font-semibold text-[#64748B]">
                    Subjek
                  </th>
                  <th scope="col" className="py-3 px-4 text-xs font-semibold text-[#64748B]">
                    Tanggal
                  </th>
                  <th scope="col" className="py-3 px-4 text-xs font-semibold text-[#64748B]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map((record) => {
                  const def = SURAT_TEMPLATES.find((t) => t.code === record.code);
                  return (
                    <tr
                      key={record.id}
                      className="border-b border-[#E2E8F0] last:border-0 hover:bg-[#F5F7FA]/60"
                    >
                      <td className="py-3 px-6 text-xs font-mono text-[#172033] whitespace-nowrap">
                        {record.number}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#172033]">
                        {def?.title ?? record.code}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#172033]">
                        {record.subjectName}
                        {record.employeeCode ? (
                          <span className="text-[#64748B]"> · {record.employeeCode}</span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#64748B] whitespace-nowrap">
                        {new Date(record.createdAt).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRedownload(record)}
                            aria-label={`Unduh ${record.number}`}
                            title="Unduh ulang"
                            className="p-1.5 rounded-[4px] text-[#1468E8] hover:bg-[#EAF2FF] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(record)}
                            aria-label={`Hapus ${record.number}`}
                            title="Hapus catatan"
                            className="p-1.5 rounded-[4px] text-[#DC3545] hover:bg-[#FDECEC] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
