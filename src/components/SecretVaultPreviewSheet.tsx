import React from 'react';
import { Film, FolderArchive, KeyRound, Shield } from 'lucide-react';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { BottomSheet } from './BottomSheet';

interface SecretVaultPreviewSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Crisp minimalist geometric lock/vault SVG icon reused in both
 * the Profile & Settings menu row and the Secret Vault preview header.
 */
export const VaultLockIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M7.5 10V7.75C7.5 5.26 9.51 3.25 12 3.25C14.49 3.25 16.5 5.26 16.5 7.75V10"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
    />
    <rect
      x="4.5"
      y="10"
      width="15"
      height="10.75"
      rx="2.75"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="14.7" r="1.35" fill="currentColor" />
    <path
      d="M12 16.05V18"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const VAULT_PREVIEW_FEATURES = [
  {
    id: 'encrypted-media',
    title: 'Encrypted On-Device Media',
    description:
      'Store private MP4 clips & AI images locally with AES-256 encryption (0 MB uploaded).',
    icon: Shield,
  },
  {
    id: 'separated-library',
    title: 'Separate Videos, Images & Prompts',
    description:
      'Visual thumbnail previews for media, plus cloud-synced AI prompts, models & seeds.',
    icon: Film,
  },
  {
    id: 'pin-lock',
    title: 'Optional PIN Lock & Safe Reset',
    description:
      'Choose PIN lock or keep unlocked, with zero-data-loss account passcode reset.',
    icon: KeyRound,
  },
  {
    id: 'zip-export',
    title: '1-Tap Single & .ZIP Bundle Export',
    description:
      'Download any clip individually or export your full vault organized into folders.',
    icon: FolderArchive,
  },
] as const;

export const SecretVaultPreviewSheet: React.FC<SecretVaultPreviewSheetProps> = ({
  isOpen,
  onClose,
}) => {
  const { isReducedMotion } = useMotionPreference();

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Secret Vault"
      maxWidthClass="md:max-w-md"
      testId="secret-vault-sheet"
    >
      <div className="space-y-4">
        {/* Sober Volt Obsidian Hardware Header Block */}
        <div className="rounded-[20px] fl-nested p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div
              className="w-11 h-11 rounded-[14px] bg-gradient-to-b from-[#252730] to-[#111216] border border-zinc-700/80 dark:border-[#E5F73B]/45 shadow-[0_2px_0_#0A0B0E,inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <VaultLockIcon className="w-5 h-5 text-[#E5F73B]" />
            </div>

            <span
              data-testid="secret-vault-coming-soon-pill"
              className="px-2.5 py-1 rounded-full bg-[#5F6E00]/10 dark:bg-[#E5F73B]/10 border border-[#5F6E00]/45 dark:border-[#E5F73B]/45 font-mono text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#4E5A00] dark:text-[#E5F73B] whitespace-nowrap"
            >
              Coming Soon
            </span>
          </div>

          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white leading-snug">
              Your Private Creator Store Room
            </h3>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              Keep private AI clips, reference frames, and prompts locked inside FrameLog — 100% free.
            </p>
          </div>
        </div>

        {/* 4 Compact Feature Preview Rows */}
        <div className="rounded-[20px] border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141418] divide-y divide-zinc-200/70 dark:divide-white/[0.06] overflow-hidden">
          {VAULT_PREVIEW_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.id}
                className="px-3.5 py-3 flex items-start gap-3"
              >
                <span className="w-8 h-8 rounded-xl bg-[#111114] dark:bg-[#E5F73B]/12 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-zinc-950 dark:text-white leading-snug">
                    {feature.title}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mt-0.5">
                    {feature.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Single Clean Full-Width Dismiss CTA */}
        <button
          type="button"
          data-testid="secret-vault-got-it-btn"
          onClick={onClose}
          className={`w-full h-12 rounded-2xl bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] hover:opacity-95 font-extrabold text-sm cursor-pointer ${
            isReducedMotion ? '' : 'active:scale-[0.99] transition-all'
          }`}
        >
          Got It
        </button>
      </div>
    </BottomSheet>
  );
};
