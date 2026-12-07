import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, RotateCcw } from 'lucide-react';
import {
  buildWhatsAppShareUrl,
  copyTextToClipboard,
  tryNativeShareUpdate,
} from '../utils/whatsappFormatter';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { BottomSheet } from './BottomSheet';
import { WhatsAppAiPolishButton } from './WhatsAppAiPolishButton';

export interface WhatsAppPreviewPayload {
  title: string;
  subtitle: string;
  message: string;
}

interface WhatsAppPreviewSheetProps {
  preview: WhatsAppPreviewPayload | null;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export const WhatsAppPreviewSheet: React.FC<WhatsAppPreviewSheetProps> = ({
  preview,
  onClose,
  onNotify,
}) => {
  const { triggerHaptic } = useMotionPreference();
  const [draftText, setDraftText] = useState(preview?.message ?? '');
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setDraftText(preview?.message ?? '');
    setCopied(false);
  }, [preview]);

  const isEdited = Boolean(preview && draftText !== preview.message);
  const shareUrl = draftText ? buildWhatsAppShareUrl(draftText) : '';

  const handleCopy = async () => {
    if (!draftText.trim()) return;
    const ok = await copyTextToClipboard(draftText);
    if (ok) {
      triggerHaptic(12);
      setCopied(true);
      onNotify('Daily update copied for WhatsApp ✓');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } else {
      onNotify('Could not copy update right now.');
    }
  };

  const handleShareClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!draftText.trim()) {
      e.preventDefault();
      return;
    }

    const canUseNativeShare =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    if (!canUseNativeShare) {
      return;
    }

    e.preventDefault();
    void tryNativeShareUpdate(draftText).then((handled) => {
      if (!handled && shareUrl) {
        const link = document.createElement('a');
        link.href = shareUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    });
  };

  return (
    <BottomSheet
      isOpen={Boolean(preview)}
      onClose={onClose}
      title={preview?.title ?? 'WhatsApp Update Preview'}
      subtitle={preview?.subtitle}
      maxWidthClass="md:max-w-lg"
      testId="whatsapp-preview-sheet"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <MessageCircle
              className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <span>Ready to copy or send — edit inline if needed</span>
          </div>

          {isEdited && preview && (
            <button
              type="button"
              onClick={() => setDraftText(preview.message)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-[#E5F73B] cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <label htmlFor="whatsapp-preview-textarea" className="sr-only">
          WhatsApp update message
        </label>
        <textarea
          id="whatsapp-preview-textarea"
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          rows={11}
          data-testid="whatsapp-preview-textarea"
          className="w-full p-4 rounded-2xl fl-nested font-mono text-[13px] leading-relaxed text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void handleCopy()}
            data-testid="whatsapp-sheet-copy-btn"
            className="h-12 px-5 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy Update</span>
              </>
            )}
          </button>

          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleShareClick}
            className="h-12 px-5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Send on WhatsApp</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
          </a>

          <WhatsAppAiPolishButton
            rawText={draftText}
            onNotify={onNotify}
            onPolished={(polished) => setDraftText(polished)}
            fullWidthOnMobile
            testId="whatsapp-sheet-ai-polish-btn"
          />
        </div>
      </div>
    </BottomSheet>
  );
};
