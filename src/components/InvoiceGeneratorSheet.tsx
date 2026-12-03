import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  Table2,
} from 'lucide-react';
import type { BillingRateConfig, WorkLog } from '../types/workLog';
import {
  buildInvoiceData,
  buildInvoiceWhatsAppText,
  exportInvoiceCsv,
  exportInvoiceExcel,
  exportInvoicePdf,
  generateInvoiceNumber,
  type InvoiceDatePreset,
} from '../utils/invoiceGenerator';
import { formatCurrency } from '../utils/earningsUtils';
import { copyTextToClipboard } from '../utils/whatsappFormatter';
import { BottomSheet } from './BottomSheet';

interface InvoiceGeneratorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  logs: WorkLog[];
  brands: string[];
  displayName: string;
  todayIso: string;
  rateConfig: BillingRateConfig;
  onSavePaymentNote?: (note: string) => void;
  onNotify: (message: string) => void;
}

const PRESET_OPTIONS: Array<{ id: InvoiceDatePreset; label: string }> = [
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'this_week', label: 'This Week' },
  { id: 'custom', label: 'Custom' },
];

export const InvoiceGeneratorSheet: React.FC<InvoiceGeneratorSheetProps> = ({
  isOpen,
  onClose,
  logs,
  brands,
  displayName,
  todayIso,
  rateConfig,
  onSavePaymentNote,
  onNotify,
}) => {
  const [preset, setPreset] = useState<InvoiceDatePreset>('this_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState(todayIso);
  const [brandFilter, setBrandFilter] = useState('All');
  const [showFilter, setShowFilter] = useState('All');
  const [clientName, setClientName] = useState('');
  const [creatorName, setCreatorName] = useState(displayName || 'Creator');
  const [invoiceNumber, setInvoiceNumber] = useState(() => generateInvoiceNumber(todayIso));
  const [paymentNote, setPaymentNote] = useState(rateConfig.upiOrPaymentNote || '');
  const [copiedWa, setCopiedWa] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'xlsx' | 'csv' | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setCreatorName((prev) => prev || displayName || 'Creator');
      setInvoiceNumber((prev) => prev || generateInvoiceNumber(todayIso));
      setPaymentNote(rateConfig.upiOrPaymentNote || '');
      setCopiedWa(false);
    }
  }, [isOpen, displayName, todayIso, rateConfig.upiOrPaymentNote]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>(brands);
    for (const log of logs) {
      if (log.brand?.trim()) set.add(log.brand.trim());
    }
    return Array.from(set);
  }, [brands, logs]);

  const availableShows = useMemo(() => {
    const set = new Set<string>();
    for (const log of logs) {
      if (
        brandFilter !== 'All' &&
        log.brand.toLowerCase() !== brandFilter.toLowerCase()
      ) {
        continue;
      }
      if (log.show?.trim()) set.add(log.show.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [logs, brandFilter]);

  // Reset show filter if brand changes and show is no longer in list
  useEffect(() => {
    if (showFilter !== 'All' && !availableShows.includes(showFilter)) {
      setShowFilter('All');
    }
  }, [availableShows, showFilter]);

  const invoiceData = useMemo(
    () =>
      buildInvoiceData(
        logs,
        rateConfig,
        {
          preset,
          customStart,
          customEnd,
          brandFilter,
          showFilter,
          clientName,
          creatorName,
          invoiceNumber,
          paymentNote,
        },
        todayIso
      ),
    [
      logs,
      rateConfig,
      preset,
      customStart,
      customEnd,
      brandFilter,
      showFilter,
      clientName,
      creatorName,
      invoiceNumber,
      paymentNote,
      todayIso,
    ]
  );

  const persistNoteIfChanged = () => {
    const trimmed = paymentNote.trim();
    if (onSavePaymentNote && trimmed !== (rateConfig.upiOrPaymentNote || '').trim()) {
      onSavePaymentNote(trimmed);
    }
  };

  const handleExportPdf = async () => {
    if (exportingFormat) return;
    setExportingFormat('pdf');
    try {
      persistNoteIfChanged();
      const filename = await exportInvoicePdf(invoiceData);
      onNotify(`Downloaded ${filename}`);
    } catch {
      onNotify('Could not generate PDF invoice right now.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportExcel = async () => {
    if (exportingFormat) return;
    setExportingFormat('xlsx');
    try {
      persistNoteIfChanged();
      const filename = await exportInvoiceExcel(invoiceData);
      onNotify(`Downloaded ${filename}`);
    } catch {
      onNotify('Could not generate Excel invoice right now.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportCsv = () => {
    if (exportingFormat) return;
    setExportingFormat('csv');
    try {
      persistNoteIfChanged();
      const filename = exportInvoiceCsv(invoiceData);
      onNotify(`Downloaded ${filename}`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleCopyWhatsApp = async () => {
    persistNoteIfChanged();
    const text = buildInvoiceWhatsAppText(invoiceData);
    const copied = await copyTextToClipboard(text);
    if (copied) {
      setCopiedWa(true);
      onNotify('WhatsApp invoice summary copied!');
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedWa(false);
        copiedTimerRef.current = null;
      }, 2000);
    } else {
      onNotify('Could not copy invoice summary right now.');
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Invoice Generator"
      subtitle="PDF · Excel · CSV · WhatsApp — 100% Client-Side"
      maxWidthClass="md:max-w-2xl"
      testId="invoice-generator-sheet"
    >
      <div className="space-y-4">
        {/* Date Range Presets */}
        <div className="space-y-2">
          <span className="block text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
            Billing Period
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="group" aria-label="Invoice date range">
            {PRESET_OPTIONS.map((opt) => {
              const active = preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPreset(opt.id)}
                  className={`h-9 px-3 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                      : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' && (
            <div className="grid grid-cols-2 gap-2 pt-1 animate-panel-enter">
              <div>
                <label
                  htmlFor="inv-custom-start"
                  className="block text-[10px] uppercase tracking-wider font-semibold text-zinc-500 mb-1"
                >
                  From
                </label>
                <input
                  id="inv-custom-start"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full h-10 px-3 rounded-[14px] fl-nested font-mono text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-custom-end"
                  className="block text-[10px] uppercase tracking-wider font-semibold text-zinc-500 mb-1"
                >
                  To
                </label>
                <input
                  id="inv-custom-end"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full h-10 px-3 rounded-[14px] fl-nested font-mono text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Brand & Show Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="inv-brand-filter"
              className="block text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400 mb-1"
            >
              Brand / Client Platform
            </label>
            <select
              id="inv-brand-filter"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full h-10 px-3.5 rounded-[16px] fl-nested text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
            >
              <option value="All">All Brands</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="inv-show-filter"
              className="block text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400 mb-1"
            >
              Show Filter
            </label>
            <select
              id="inv-show-filter"
              value={showFilter}
              onChange={(e) => setShowFilter(e.target.value)}
              className="w-full h-10 px-3.5 rounded-[16px] fl-nested text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
            >
              <option value="All">All Shows</option>
              {availableShows.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional Header Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="inv-creator-name"
              className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              Creator / Studio Name
            </label>
            <input
              id="inv-creator-name"
              type="text"
              value={creatorName}
              onChange={(e) => setCreatorName(e.target.value)}
              placeholder="Your name or studio"
              className="w-full h-10 px-3.5 rounded-[16px] fl-nested text-[16px] sm:text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
            />
          </div>

          <div>
            <label
              htmlFor="inv-client-name"
              className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              Bill To / Client Name (Optional)
            </label>
            <input
              id="inv-client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. KukuFM Production Team"
              className="w-full h-10 px-3.5 rounded-[16px] fl-nested text-[16px] sm:text-xs font-medium text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
            />
          </div>

          <div>
            <label
              htmlFor="inv-number"
              className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              Invoice #
            </label>
            <input
              id="inv-number"
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="FL-2026-1202"
              className="w-full h-10 px-3.5 rounded-[16px] fl-nested font-mono text-[16px] sm:text-xs font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
            />
          </div>

          <div>
            <label
              htmlFor="inv-payment-note"
              className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              UPI ID / Payment Note (Optional)
            </label>
            <input
              id="inv-payment-note"
              type="text"
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              placeholder="e.g. creator@upi · Due in 7 days"
              className="w-full h-10 px-3.5 rounded-[16px] fl-nested text-[16px] sm:text-xs font-medium text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
            />
          </div>
        </div>

        {/* Live Itemized Preview Card */}
        <div
          data-testid="invoice-preview-card"
          className="rounded-[22px] p-4 bg-[#111114] dark:bg-[#191920] text-white border border-zinc-800 dark:border-white/[0.1] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-bold text-[#E5F73B]">
                {invoiceData.invoiceNumber}
              </p>
              <p className="text-xs text-zinc-400 mt-0.5">{invoiceData.rangeLabel}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
                Grand Total
              </p>
              <p
                data-testid="invoice-grand-total"
                className="font-mono text-xl sm:text-2xl font-extrabold text-[#E5F73B] tabular-nums"
              >
                {formatCurrency(invoiceData.grandTotal, invoiceData.currency)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-white/[0.08] font-mono text-xs tabular-nums">
            <div>
              <span className="block text-[10px] text-zinc-400 font-sans">Episodes</span>
              <span className="font-bold text-white">{invoiceData.totalEpisodes}</span>
            </div>
            <div>
              <span className="block text-[10px] text-zinc-400 font-sans">Duration</span>
              <span className="font-bold text-white">{invoiceData.totalDurationClock}</span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] text-zinc-400 font-sans">Applied Rate</span>
              <span className="font-bold text-zinc-200 truncate block">
                {invoiceData.effectiveRateSummary}
              </span>
            </div>
          </div>

          {invoiceData.items.length > 0 ? (
            <div className="pt-2.5 border-t border-white/[0.08] max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {invoiceData.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-white/[0.05] last:border-0"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-zinc-400 mr-1.5">{item.date.slice(5)}</span>
                    <span className="font-semibold text-white truncate">
                      {item.brand} · {item.show}
                    </span>
                    <span className="text-zinc-400 ml-1">({item.episodesLabel})</span>
                  </div>
                  <div className="font-mono shrink-0 text-right tabular-nums">
                    <span className="text-zinc-400 mr-2">{item.durationFormatted}</span>
                    <span className="font-bold text-[#E5F73B]">
                      {formatCurrency(item.lineTotal, invoiceData.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-400 pt-2 border-t border-white/[0.08]">
              No work logs match the selected period &amp; filters.
            </p>
          )}
        </div>

        {/* 4 Export Format Buttons */}
        <div className="space-y-2">
          <span className="block text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
            Export Invoice
          </span>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={invoiceData.items.length === 0 || exportingFormat !== null}
              className="h-12 px-4 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>{exportingFormat === 'pdf' ? 'Building PDF...' : 'PDF Invoice'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={invoiceData.items.length === 0 || exportingFormat !== null}
              className="h-12 px-4 rounded-full bg-[#111114] dark:bg-[#1E1E26] hover:bg-zinc-800 dark:hover:bg-[#272732] text-white border border-zinc-800 dark:border-white/10 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
              <span>{exportingFormat === 'xlsx' ? 'Building Excel...' : 'Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={invoiceData.items.length === 0 || exportingFormat !== null}
              className="h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/25 text-zinc-900 dark:text-zinc-100 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Table2 className="w-4 h-4 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>CSV (.csv)</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyWhatsApp()}
              disabled={invoiceData.items.length === 0}
              className="h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-zinc-900 dark:text-zinc-100 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
            >
              {copiedWa ? (
                <>
                  <Check className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <MessageSquare className="w-4 h-4 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
                  <span>WhatsApp Copy</span>
                  <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
};
