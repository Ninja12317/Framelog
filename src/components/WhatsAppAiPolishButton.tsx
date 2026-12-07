import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { copyTextToClipboard } from '../utils/whatsappFormatter';
import {
  polishWhatsAppWithAi,
  type WhatsAppPolishTone,
} from '../utils/subqClient';
import { useAiAssist } from '../hooks/useAiAssist';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { BottomSheet } from './BottomSheet';

interface WhatsAppAiPolishButtonProps {
  rawText: string;
  onNotify: (message: string) => void;
  onPolished?: (polishedText: string) => void;
  compact?: boolean;
  fullWidthOnMobile?: boolean;
  testId?: string;
}

const TONE_OPTIONS: Array<{
  tone: WhatsAppPolishTone;
  label: string;
  description: string;
}> = [
  {
    tone: 'studio',
    label: 'Studio Crisp',
    description: 'High-signal EOD summary for team & studio WhatsApp groups',
  },
  {
    tone: 'crisp',
    label: 'Client Formal',
    description: 'Structured delivery update ready to send to brand clients',
  },
  {
    tone: 'billing',
    label: 'Extra-Correction Note',
    description: 'Highlights rework, extra corrections & billed durations clearly',
  },
];

export const WhatsAppAiPolishButton: React.FC<WhatsAppAiPolishButtonProps> = ({
  rawText,
  onNotify,
  onPolished,
  compact = false,
  fullWidthOnMobile = false,
  testId = 'whatsapp-ai-polish-btn',
}) => {
  const { aiEnabled } = useAiAssist();
  const isOnline = useOnlineStatus();
  const { triggerHaptic } = useMotionPreference();

  const [chooserOpen, setChooserOpen] = useState(false);
  const [polishingTone, setPolishingTone] = useState<WhatsAppPolishTone | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justCopied, setJustCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  if (!aiEnabled || !(rawText ?? '').trim()) {
    return null;
  }

  const handleSelectTone = async (tone: WhatsAppPolishTone) => {
    if (polishingTone) return;
    if (!isOnline) {
      setErrorMsg('You are offline. Connect to internet to polish with AI.');
      return;
    }

    setErrorMsg(null);
    setPolishingTone(tone);
    try {
      const polished = await polishWhatsAppWithAi({ rawText, tone });
      onPolished?.(polished);
      const copied = await copyTextToClipboard(polished);
      triggerHaptic(12);
      setChooserOpen(false);
      if (copied) {
        setJustCopied(true);
        onNotify('Polished update copied for WhatsApp ✓');
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          setJustCopied(false);
          copyTimerRef.current = null;
        }, 1800);
      } else {
        onNotify('Polished update ready — copy manually if blocked.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not polish update right now.';
      setErrorMsg(msg);
      onNotify(msg);
    } finally {
      setPolishingTone(null);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid={testId}
        onClick={() => {
          setErrorMsg(null);
          setChooserOpen(true);
        }}
        className={`${
          fullWidthOnMobile
            ? 'h-12 px-5 sm:col-span-2'
            : compact
            ? 'h-8 px-3'
            : 'h-10 px-3.5'
        } rounded-full text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
          justCopied
            ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
            : 'fl-nested text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/60'
        }`}
      >
        {justCopied ? (
          <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" aria-hidden="true" />
        ) : (
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-[#5F6E00] dark:bg-[#E5F73B] shrink-0"
          />
        )}
        <span>{justCopied ? 'Polished & Copied' : 'AI Polish'}</span>
      </button>

      <BottomSheet
        isOpen={chooserOpen}
        onClose={() => {
          if (!polishingTone) setChooserOpen(false);
        }}
        title="AI Polish"
        subtitle="Pick a WhatsApp tone · All episodes & durations preserved"
        maxWidthClass="md:max-w-sm"
        testId="whatsapp-polish-sheet"
      >
        <div className="space-y-2.5">
          {errorMsg && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-2xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          {TONE_OPTIONS.map((opt) => {
            const busy = polishingTone === opt.tone;
            return (
              <button
                key={opt.tone}
                type="button"
                disabled={Boolean(polishingTone)}
                data-testid={`polish-tone-${opt.tone}`}
                onClick={() => void handleSelectTone(opt.tone)}
                className="w-full rounded-[20px] fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 p-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-zinc-950 dark:text-white">
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                    {opt.description}
                  </p>
                </div>
                <span className="w-8 h-8 rounded-full bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] flex items-center justify-center shrink-0">
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#E5F73B]" aria-hidden="true" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </>
  );
};
