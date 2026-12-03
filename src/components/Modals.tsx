import React, { useEffect, useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, X } from 'lucide-react';
import type { WorkLog } from '../types/workLog';
import type { ForegroundPushMessage } from '../services/pushService';
import { formatEpisodesBreakdown } from '../utils/metrics';

interface DeleteConfirmModalProps {
  log: WorkLog | null;
  onCancel: () => void;
  onConfirm: (id: string) => Promise<void>;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  log,
  onCancel,
  onConfirm,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setIsDeleting(false);
  }, [log?.id]);

  if (!log) return null;

  const handleConfirm = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await onConfirm(log.id);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onCancel();
      }}
    >
      <div className="animate-panel-enter w-full max-w-sm rounded-[26px] bg-white dark:bg-[#141417]/95 border border-zinc-200 dark:border-white/10 shadow-2xl p-6 text-zinc-950 dark:text-white">
        <div className="w-11 h-11 rounded-2xl bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center mb-4">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <h3 id="delete-modal-title" className="text-lg font-bold tracking-tight">
          Delete work log?
        </h3>
        <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          This will permanently remove{' '}
          <span className="font-semibold text-zinc-950 dark:text-white">{log.show}</span>{' '}
          ({formatEpisodesBreakdown(log.episodes)}) from {log.brand}.
        </p>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="flex-1 h-11 rounded-full fl-nested text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-white/20 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void handleConfirm()}
            className="flex-1 h-11 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {isDeleting ? 'Deleting...' : 'Delete Log'}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface ToastBannerAction {
  label: string;
  onClick: () => void;
}

interface ToastBannerProps {
  message: string | null;
  action?: ToastBannerAction;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ message, action, onDismiss }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="toast-banner"
      className="animate-panel-enter fixed bottom-[92px] lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-6 z-[60] w-[calc(100%-32px)] max-w-sm flex items-center gap-2.5 rounded-full bg-[#111114] dark:bg-[#1E1E24] text-white border border-[#E5F73B]/40 px-4 py-2.5 shadow-2xl"
    >
      <CheckCircle2 className="w-4 h-4 text-[#E5F73B] shrink-0" aria-hidden="true" />
      <span className="text-sm font-medium flex-1 min-w-0 truncate">{message}</span>
      {action && (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onDismiss();
          }}
          data-testid="toast-action-btn"
          className="shrink-0 px-3 py-1 rounded-full bg-[#E5F73B] text-[#09090B] text-xs font-bold hover:brightness-95 active:scale-[0.97] transition-all cursor-pointer"
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-0.5 text-zinc-400 hover:text-white cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

interface ForegroundPushToastProps {
  push: ForegroundPushMessage | null;
  onOpen: (url: string) => void;
  onDismiss: () => void;
}

export const ForegroundPushToast: React.FC<ForegroundPushToastProps> = ({
  push,
  onOpen,
  onDismiss,
}) => {
  if (!push) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="animate-panel-enter fixed top-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 rounded-[24px] bg-[#111115]/95 backdrop-blur-xl text-white border border-[#E5F73B]/45 shadow-2xl p-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[#E5F73B] text-[#09090B] flex items-center justify-center shrink-0">
          <BellRing className="w-4 h-4" aria-hidden="true" />
        </div>
        <button
          type="button"
          onClick={() => onOpen(push.url)}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <p className="text-sm font-bold text-white leading-snug">{push.title}</p>
          {push.body && (
            <p className="text-xs text-zinc-300 mt-1 leading-relaxed">{push.body}</p>
          )}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss push alert"
          className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
