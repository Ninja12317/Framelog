import React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { WorkLog } from '../types/workLog';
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
  if (!log) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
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
            onClick={onCancel}
            className="flex-1 h-11 rounded-full fl-nested text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-white/20 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onConfirm(log.id)}
            className="flex-1 h-11 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Delete Log
          </button>
        </div>
      </div>
    </div>
  );
};

interface ToastBannerProps {
  message: string | null;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ message, onDismiss }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-panel-enter fixed bottom-24 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm flex items-center gap-2.5 rounded-full bg-[#111114] dark:bg-[#1E1E24] text-white border border-[#E5F73B]/40 px-4 py-3 shadow-2xl"
    >
      <CheckCircle2 className="w-4 h-4 text-[#E5F73B] shrink-0" aria-hidden="true" />
      <span className="text-sm font-medium">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 text-zinc-400 hover:text-white cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
