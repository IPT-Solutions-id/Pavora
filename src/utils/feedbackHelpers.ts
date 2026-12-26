export type ConfirmTone = 'danger' | 'warning' | 'primary';

export interface ConfirmOptions {
  title: string;
  message: string;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

export interface NormalizedConfirmConfig {
  title: string;
  message: string;
  detail?: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: ConfirmTone;
}

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  title?: string;
  durationMs?: number;
}

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title?: string;
  message: string;
  durationMs: number;
  createdAt: number;
}

export const MAX_VISIBLE_TOASTS = 4;

export function getDefaultConfirmLabel(tone: ConfirmTone): string {
  switch (tone) {
    case 'danger':
      return 'Ya, Hapus';
    case 'warning':
      return 'Ya, Lanjutkan';
    case 'primary':
    default:
      return 'Konfirmasi';
  }
}

export function resolveConfirmDialogConfig(options: ConfirmOptions): NormalizedConfirmConfig {
  const tone: ConfirmTone = options.tone ?? 'danger';
  return {
    title: options.title.trim() || 'Konfirmasi Tindakan',
    message: options.message.trim() || 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
    detail: options.detail?.trim() || undefined,
    confirmLabel: options.confirmLabel?.trim() || getDefaultConfirmLabel(tone),
    cancelLabel: options.cancelLabel?.trim() || 'Batal',
    tone,
  };
}

export function getDefaultToastDurationMs(tone: ToastTone): number {
  if (tone === 'error' || tone === 'warning') {
    return 4800;
  }
  return 3800;
}

export function appendToastItem(
  existing: ToastItem[],
  next: ToastItem,
  maxVisible: number = MAX_VISIBLE_TOASTS
): ToastItem[] {
  const normalizedMsg = next.message.trim().toLowerCase();
  const deduped = existing.filter(
    (item) => !(item.tone === next.tone && item.message.trim().toLowerCase() === normalizedMsg)
  );
  const combined = [...deduped, next];
  if (combined.length <= maxVisible) {
    return combined;
  }
  return combined.slice(combined.length - maxVisible);
}

export function removeToastItem(existing: ToastItem[], id: string): ToastItem[] {
  return existing.filter((item) => item.id !== id);
}
