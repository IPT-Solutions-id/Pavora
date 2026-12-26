import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Trash2,
  X,
} from 'lucide-react';
import {
  ConfirmOptions,
  NormalizedConfirmConfig,
  ToastItem,
  ToastOptions,
  ToastTone,
  appendToastItem,
  getDefaultToastDurationMs,
  removeToastItem,
  resolveConfirmDialogConfig,
} from '../../utils/feedbackHelpers';

export type { ConfirmOptions, ToastItem, ToastOptions, ToastTone };

interface PendingConfirmRequest {
  config: NormalizedConfirmConfig;
  resolve: (accepted: boolean) => void;
}

export interface ToastController {
  show: (tone: ToastTone, message: string, options?: ToastOptions) => string;
  success: (message: string, options?: ToastOptions) => string;
  error: (message: string, options?: ToastOptions) => string;
  warning: (message: string, options?: ToastOptions) => string;
  info: (message: string, options?: ToastOptions) => string;
  dismiss: (id: string) => void;
}

interface FeedbackContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toast: ToastController;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const FALLBACK_TOAST: ToastController = {
  show: () => '',
  success: () => '',
  error: () => '',
  warning: () => '',
  info: () => '',
  dismiss: () => undefined,
};

const FALLBACK_CONTEXT: FeedbackContextValue = {
  confirm: async () => true,
  toast: FALLBACK_TOAST,
};

export const FeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [confirmQueue, setConfirmQueue] = useState<PendingConfirmRequest[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const acceptBtnRef = useRef<HTMLButtonElement | null>(null);

  const activeConfirm = confirmQueue[0] ?? null;

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    const config = resolveConfirmDialogConfig(options);
    return new Promise<boolean>((resolve) => {
      setConfirmQueue((prev) => [...prev, { config, resolve }]);
    });
  }, []);

  const settleActiveConfirm = useCallback((accepted: boolean) => {
    setConfirmQueue((prev) => {
      if (prev.length === 0) return prev;
      const [current, ...rest] = prev;
      current.resolve(accepted);
      return rest;
    });
  }, []);

  // Keyboard Escape cancels active confirm dialog & sets initial focus safely
  useEffect(() => {
    if (!activeConfirm) return;
    if (activeConfirm.config.tone === 'danger') {
      cancelBtnRef.current?.focus();
    } else {
      acceptBtnRef.current?.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        settleActiveConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeConfirm, settleActiveConfirm]);

  // Clean up pending toast timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => removeToastItem(prev, id));
  }, []);

  const showToast = useCallback(
    (tone: ToastTone, message: string, options?: ToastOptions): string => {
      const trimmed = message.trim();
      if (!trimmed) return '';
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = options?.durationMs ?? getDefaultToastDurationMs(tone);
      const item: ToastItem = {
        id,
        tone,
        title: options?.title?.trim() || undefined,
        message: trimmed,
        durationMs,
        createdAt: Date.now(),
      };

      setToasts((prev) => appendToastItem(prev, item));

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => removeToastItem(prev, id));
      }, durationMs);
      timersRef.current.set(id, timer);

      return id;
    },
    []
  );

  const toast = useMemo<ToastController>(
    () => ({
      show: showToast,
      success: (message, options) => showToast('success', message, options),
      error: (message, options) => showToast('error', message, options),
      warning: (message, options) => showToast('warning', message, options),
      info: (message, options) => showToast('info', message, options),
      dismiss: dismissToast,
    }),
    [showToast, dismissToast]
  );

  const contextValue = useMemo<FeedbackContextValue>(
    () => ({ confirm, toast }),
    [confirm, toast]
  );

  return (
    <FeedbackContext.Provider value={contextValue}>
      {children}

      {/* Global Confirmation Modal (replaces window.confirm across all portals) */}
      {activeConfirm && (
        <div
          className="fixed inset-0 z-[70] bg-[#0B1736]/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              settleActiveConfirm(false);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="global-confirm-title"
            aria-describedby="global-confirm-message"
            data-testid="global-confirm-dialog"
            data-confirm-tone={activeConfirm.config.tone}
            className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-[6px] shadow-2xl overflow-hidden"
          >
            {/* Semantic top accent bar */}
            <div
              className={`h-1 w-full ${
                activeConfirm.config.tone === 'danger'
                  ? 'bg-[#DC3545]'
                  : activeConfirm.config.tone === 'warning'
                    ? 'bg-[#B87D00]'
                    : 'bg-[#1468E8]'
              }`}
            />

            <div className="p-6">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-10 h-10 rounded-[6px] flex items-center justify-center shrink-0 border ${
                    activeConfirm.config.tone === 'danger'
                      ? 'bg-[#FEF2F2] text-[#DC3545] border-[#FECACA]'
                      : activeConfirm.config.tone === 'warning'
                        ? 'bg-[#FFF8EB] text-[#B87D00] border-[#FDE68A]'
                        : 'bg-[#EAF2FF] text-[#1468E8] border-[#C9DDFB]'
                  }`}
                >
                  {activeConfirm.config.tone === 'danger' ? (
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                  ) : activeConfirm.config.tone === 'warning' ? (
                    <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Info className="w-5 h-5" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h2
                    id="global-confirm-title"
                    className="text-base font-bold text-[#102B69] leading-snug"
                  >
                    {activeConfirm.config.title}
                  </h2>
                  <p
                    id="global-confirm-message"
                    className="text-sm text-[#172033] leading-relaxed mt-1.5"
                  >
                    {activeConfirm.config.message}
                  </p>
                  {activeConfirm.config.detail && (
                    <div className="mt-3 px-3 py-2 bg-[#F5F7FA] border border-[#E2E8F0] rounded-[4px] text-xs text-[#64748B] leading-relaxed">
                      {activeConfirm.config.detail}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-end gap-2.5">
                <button
                  ref={cancelBtnRef}
                  type="button"
                  data-testid="confirm-dialog-cancel"
                  onClick={() => settleActiveConfirm(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#102B69] bg-white hover:bg-[#F5F7FA] border border-[#CBD5E1] rounded-[4px] transition-colors cursor-pointer"
                >
                  {activeConfirm.config.cancelLabel}
                </button>
                <button
                  ref={acceptBtnRef}
                  type="button"
                  data-testid="confirm-dialog-accept"
                  onClick={() => settleActiveConfirm(true)}
                  className={`px-4 py-2 text-xs font-semibold text-white rounded-[4px] transition-colors cursor-pointer ${
                    activeConfirm.config.tone === 'danger'
                      ? 'bg-[#DC3545] hover:bg-[#B91C1C]'
                      : activeConfirm.config.tone === 'warning'
                        ? 'bg-[#B87D00] hover:bg-[#926200]'
                        : 'bg-[#1468E8] hover:bg-[#102B69]'
                  }`}
                >
                  {activeConfirm.config.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Floating Toast Stack */}
      {toasts.length > 0 && (
        <div
          data-testid="global-toast-stack"
          aria-live="polite"
          aria-atomic="false"
          className="fixed top-[72px] right-4 z-[80] w-[calc(100%-2rem)] max-w-sm space-y-2 pointer-events-none"
        >
          {toasts.map((item) => {
            const borderTone =
              item.tone === 'success'
                ? 'border-l-[#16A36A]'
                : item.tone === 'error'
                  ? 'border-l-[#DC3545]'
                  : item.tone === 'warning'
                    ? 'border-l-[#B87D00]'
                    : 'border-l-[#1468E8]';

            const iconTone =
              item.tone === 'success'
                ? 'text-[#16A36A]'
                : item.tone === 'error'
                  ? 'text-[#DC3545]'
                  : item.tone === 'warning'
                    ? 'text-[#B87D00]'
                    : 'text-[#1468E8]';

            return (
              <div
                key={item.id}
                role="status"
                data-testid="global-toast-item"
                data-toast-tone={item.tone}
                className={`pointer-events-auto bg-white border border-[#E2E8F0] border-l-4 ${borderTone} rounded-[6px] shadow-lg px-3.5 py-3 flex items-start gap-2.5`}
              >
                <span className={`mt-0.5 shrink-0 ${iconTone}`} aria-hidden="true">
                  {item.tone === 'success' ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : item.tone === 'error' ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : item.tone === 'warning' ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <Info className="w-4 h-4" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  {item.title && (
                    <p className="text-xs font-bold text-[#102B69] leading-snug">{item.title}</p>
                  )}
                  <p className="text-xs text-[#172033] leading-relaxed">{item.message}</p>
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Tutup notifikasi"
                  className="p-1 text-[#64748B] hover:text-[#102B69] hover:bg-[#F5F7FA] rounded-[4px] shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </FeedbackContext.Provider>
  );
};

export function useConfirm(): (options: ConfirmOptions) => Promise<boolean> {
  const ctx = useContext(FeedbackContext);
  return ctx ? ctx.confirm : FALLBACK_CONTEXT.confirm;
}

export function useToast(): ToastController {
  const ctx = useContext(FeedbackContext);
  return ctx ? ctx.toast : FALLBACK_CONTEXT.toast;
}
