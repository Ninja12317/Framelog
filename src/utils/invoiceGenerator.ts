import type { BillingRateConfig, WorkLog } from '../types/workLog';
import {
  formatDurationClock,
  formatFullDuration,
  formatReadableDate,
  resolvePresetDateRange,
} from './metrics';
import {
  calculateLogEarnings,
  formatCurrency,
  formatCurrencyPdf,
  getPricingModeMeta,
  resolveRateForBrand,
} from './earningsUtils';

export type InvoiceDatePreset = 'this_month' | 'last_month' | 'this_week' | 'custom';

export interface InvoiceConfig {
  preset: InvoiceDatePreset;
  customStart: string;
  customEnd: string;
  brandFilter: string; // 'All' or exact brand
  showFilter: string; // 'All' or exact show
  clientName: string;
  creatorName: string;
  invoiceNumber: string;
  paymentNote: string;
}

export interface InvoiceLineItem {
  id: string;
  date: string;
  brand: string;
  show: string;
  episodesLabel: string;
  episodeCount: number;
  durationSeconds: number;
  durationFormatted: string;
  appliedRate: number;
  rateLabel: string;
  rateLabelPdf: string;
  lineTotal: number;
}

export interface InvoiceDocumentData {
  invoiceNumber: string;
  issuedDateIso: string;
  rangeLabel: string;
  brandLabel: string;
  showLabel: string;
  creatorName: string;
  clientName: string;
  paymentNote: string;
  currency: BillingRateConfig['currency'];
  pricingMode: BillingRateConfig['pricingMode'];
  pricingUnitLabel: string;
  items: InvoiceLineItem[];
  totalEpisodes: number;
  totalSeconds: number;
  totalDurationClock: string;
  totalDurationFull: string;
  grandTotal: number;
  effectiveRateSummary: string;
}

/**
 * Auto-generates a clean studio invoice number like "FL-2026-1202".
 */
export function generateInvoiceNumber(todayIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso);
  if (!match) return 'FL-2026-0001';
  return `FL-${match[1]}-${match[2]}${match[3]}`;
}

/**
 * Pure invoice builder: filters logs by preset/range/brand/show and computes itemized billing rows.
 */
export function buildInvoiceData(
  logs: WorkLog[],
  rateConfig: BillingRateConfig,
  invoiceConfig: InvoiceConfig,
  todayIso: string
): InvoiceDocumentData {
  const range = resolvePresetDateRange(
    invoiceConfig.preset,
    todayIso,
    invoiceConfig.customStart,
    invoiceConfig.customEnd
  );

  const filtered = logs
    .filter((log) => {
      if (range.start && log.date < range.start) return false;
      if (range.end && log.date > range.end) return false;
      if (
        invoiceConfig.brandFilter !== 'All' &&
        log.brand.toLowerCase() !== invoiceConfig.brandFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        invoiceConfig.showFilter !== 'All' &&
        log.show.toLowerCase() !== invoiceConfig.showFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.createdAt - b.createdAt));

  const modeMeta = getPricingModeMeta(rateConfig.pricingMode);

  let totalEpisodes = 0;
  let totalSeconds = 0;
  let grandTotal = 0;
  const uniqueRates = new Set<number>();

  const items: InvoiceLineItem[] = filtered.map((log) => {
    const { rate } = resolveRateForBrand(log.brand, rateConfig);
    uniqueRates.add(rate);
    const rawLineTotal = calculateLogEarnings(log, rateConfig);
    const lineTotal = Number.isFinite(rawLineTotal) && rawLineTotal > 0 ? rawLineTotal : 0;
    const epCount = Array.isArray(log.episodes) ? log.episodes.length : 0;
    const rawSecs = Number(log.totalDurationSeconds);
    const durSecs = Number.isFinite(rawSecs) && rawSecs > 0 ? Math.round(rawSecs) : 0;

    totalEpisodes += epCount;
    totalSeconds += durSecs;
    grandTotal += lineTotal;

    const episodesLabel =
      log.episodes && log.episodes.length > 0
        ? log.episodes.map((e) => e.episodeNo.trim() || 'Ep').join(', ')
        : '—';

    return {
      id: log.id,
      date: log.date,
      brand: log.brand,
      show: log.show,
      episodesLabel,
      episodeCount: epCount,
      durationSeconds: durSecs,
      durationFormatted: formatDurationClock(durSecs),
      appliedRate: rate,
      rateLabel: `${formatCurrency(rate, rateConfig.currency)} ${modeMeta.shortUnit}`,
      rateLabelPdf: `${formatCurrencyPdf(rate, rateConfig.currency)} ${modeMeta.shortUnit}`,
      lineTotal,
    };
  });

  const effectiveRateSummary =
    uniqueRates.size <= 1
      ? `${formatCurrency(
          uniqueRates.size === 1 ? Array.from(uniqueRates)[0] : rateConfig.baseRate,
          rateConfig.currency
        )} ${modeMeta.shortUnit}`
      : `Custom brand rates (${modeMeta.label})`;

  return {
    invoiceNumber: invoiceConfig.invoiceNumber.trim() || generateInvoiceNumber(todayIso),
    issuedDateIso: todayIso,
    rangeLabel: range.label,
    brandLabel: invoiceConfig.brandFilter === 'All' ? 'All Brands' : invoiceConfig.brandFilter,
    showLabel: invoiceConfig.showFilter === 'All' ? 'All Shows' : invoiceConfig.showFilter,
    creatorName: invoiceConfig.creatorName.trim() || 'Creator',
    clientName: invoiceConfig.clientName.trim(),
    paymentNote: invoiceConfig.paymentNote.trim(),
    currency: rateConfig.currency,
    pricingMode: rateConfig.pricingMode,
    pricingUnitLabel: modeMeta.label,
    items,
    totalEpisodes,
    totalSeconds,
    totalDurationClock: formatDurationClock(totalSeconds),
    totalDurationFull: formatFullDuration(totalSeconds),
    grandTotal: Math.round(grandTotal * 100) / 100,
    effectiveRateSummary,
  };
}

function sanitizeFilenameSlug(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Invoice';
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  let scheduledRevoke = false;
  try {
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    scheduledRevoke = true;
  } finally {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
    if (!scheduledRevoke) {
      URL.revokeObjectURL(url);
    }
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Pure CSV invoice serializer (RFC-4180 escaped with UTF-8 BOM).
 */
export function buildInvoiceCsvString(data: InvoiceDocumentData): string {
  const headerMeta: Array<Array<string | number>> = [
    ['FrameLog Creator Invoice'],
    ['Invoice #', data.invoiceNumber],
    ['Issued On', formatReadableDate(data.issuedDateIso)],
    ['Creator / Studio', data.creatorName],
    ...(data.clientName ? [['Bill To', data.clientName]] : []),
    ['Billing Period', data.rangeLabel],
    ['Brand Filter', data.brandLabel],
    ['Pricing Mode', `${data.pricingUnitLabel} (${data.currency})`],
    ...(data.paymentNote ? [['Payment / UPI Note', data.paymentNote]] : []),
    [],
    ['Date', 'Brand', 'Show', 'Episodes', 'Ep Count', 'Duration (MM:SS)', 'Rate', `Line Total (${data.currency})`],
  ];

  const rows = data.items.map((item) => [
    item.date,
    item.brand,
    item.show,
    item.episodesLabel,
    item.episodeCount,
    item.durationFormatted,
    item.rateLabel,
    (Math.round(item.lineTotal * 100) / 100).toFixed(2),
  ]);

  const totalRow: Array<string | number> = [
    'GRAND TOTAL',
    '',
    '',
    '',
    data.totalEpisodes,
    data.totalDurationClock,
    data.effectiveRateSummary,
    data.grandTotal.toFixed(2),
  ];

  const allLines = [...headerMeta, ...rows, [], totalRow].map((row) =>
    row.map(escapeCsvCell).join(',')
  );

  return '\uFEFF' + allLines.join('\r\n');
}

export function exportInvoiceCsv(data: InvoiceDocumentData): string {
  const filename = `FrameLog_Invoice_${sanitizeFilenameSlug(data.invoiceNumber)}.csv`;
  const csv = buildInvoiceCsvString(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function exportInvoiceExcel(data: InvoiceDocumentData): Promise<string> {
  const XLSX = await import('xlsx');
  const filename = `FrameLog_Invoice_${sanitizeFilenameSlug(data.invoiceNumber)}.xlsx`;
  const workbook = XLSX.utils.book_new();

  const sheetAoA: Array<Array<string | number>> = [
    ['FRAMELOG CREATOR INVOICE'],
    ['Invoice #', data.invoiceNumber, '', 'Issued Date', formatReadableDate(data.issuedDateIso)],
    ['From (Creator / Studio)', data.creatorName, '', 'Billing Period', data.rangeLabel],
    [
      'Bill To (Client)',
      data.clientName || '—',
      '',
      'Brand / Show',
      `${data.brandLabel}${data.showLabel !== 'All Shows' ? ` · ${data.showLabel}` : ''}`,
    ],
    ['Pricing Mode', data.pricingUnitLabel, '', 'Currency', data.currency],
    ...(data.paymentNote ? [['UPI / Payment Note', data.paymentNote]] : []),
    [],
    ['Date', 'Brand', 'Show', 'Episodes', 'Ep Count', 'Duration (MM:SS)', 'Rate', `Line Total (${data.currency})`],
    ...data.items.map((item) => [
      item.date,
      item.brand,
      item.show,
      item.episodesLabel,
      item.episodeCount,
      item.durationFormatted,
      item.rateLabel,
      Math.round(item.lineTotal * 100) / 100,
    ]),
    [],
    [
      'GRAND TOTAL',
      '',
      '',
      `${data.items.length} entries`,
      data.totalEpisodes,
      data.totalDurationClock,
      data.effectiveRateSummary,
      data.grandTotal,
    ],
  ];

  const sheet = XLSX.utils.aoa_to_sheet(sheetAoA);
  sheet['!cols'] = [
    { wch: 22 },
    { wch: 16 },
    { wch: 22 },
    { wch: 24 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(workbook, sheet, 'Invoice');

  const arrayBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function exportInvoicePdf(data: InvoiceDocumentData): Promise<string> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const filename = `FrameLog_Invoice_${sanitizeFilenameSlug(data.invoiceNumber)}.pdf`;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;

  // Obsidian Studio Header Banner
  const headerHeight = 92;
  doc.setFillColor(12, 12, 15);
  doc.roundedRect(marginX, 28, pageWidth - marginX * 2, headerHeight, 12, 12, 'F');

  // Volt Brand Mark
  doc.setFillColor(229, 247, 59);
  doc.roundedRect(marginX + 18, 44, 18, 22, 4, 4, 'F');
  doc.setFillColor(12, 12, 15);
  doc.rect(marginX + 24, 52, 12, 4, 'F');
  doc.rect(marginX + 24, 60, 12, 6, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('INVOICE', marginX + 46, 60);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(200, 200, 210);
  doc.text(`From: ${data.creatorName}`, marginX + 46, 78);

  if (data.clientName) {
    doc.setFontSize(9);
    doc.setTextColor(165, 165, 178);
    doc.text(`Bill To: ${data.clientName}`, marginX + 46, 95);
  } else {
    doc.setFontSize(8.5);
    doc.setTextColor(150, 150, 162);
    doc.text(`Filter: ${data.brandLabel}`, marginX + 46, 95);
  }

  // Right-side metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(229, 247, 59);
  doc.text(data.invoiceNumber, pageWidth - marginX - 16, 56, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(215, 215, 224);
  doc.text(data.rangeLabel, pageWidth - marginX - 16, 74, { align: 'right' });

  doc.setFontSize(8);
  doc.setTextColor(155, 155, 168);
  doc.text(`Issued ${formatReadableDate(data.issuedDateIso)}`, pageWidth - marginX - 16, 93, {
    align: 'right',
  });

  // 3-Column KPI Strip
  const kpiY = 134;
  const kpiW = (pageWidth - marginX * 2 - 20) / 3;
  const kpis = [
    { label: 'TOTAL EPISODES', value: `${data.totalEpisodes} Episodes` },
    { label: 'TOTAL DURATION', value: data.totalDurationClock },
    { label: 'AMOUNT DUE', value: formatCurrencyPdf(data.grandTotal, data.currency) },
  ];

  kpis.forEach((kpi, i) => {
    const x = marginX + i * (kpiW + 10);
    const isTotal = i === 2;
    if (isTotal) {
      doc.setFillColor(18, 18, 22);
      doc.setDrawColor(18, 18, 22);
    } else {
      doc.setFillColor(245, 246, 248);
      doc.setDrawColor(224, 226, 232);
    }
    doc.roundedRect(x, kpiY, kpiW, 52, 8, 8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(isTotal ? 185 : 105, isTotal ? 185 : 108, isTotal ? 195 : 118);
    doc.text(kpi.label, x + 12, kpiY + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    if (isTotal) {
      doc.setTextColor(229, 247, 59);
    } else {
      doc.setTextColor(15, 15, 19);
    }
    doc.text(kpi.value, x + 12, kpiY + 39);
  });

  // Itemized Table
  const bodyRows =
    data.items.length > 0
      ? data.items.map((item) => [
          item.date,
          `${item.brand} / ${item.show}`,
          item.episodesLabel,
          item.durationFormatted,
          item.rateLabelPdf,
          formatCurrencyPdf(item.lineTotal, data.currency),
        ])
      : [['—', 'No billable logs in selected range', '—', '00:00', '—', formatCurrencyPdf(0, data.currency)]];

  autoTable(doc, {
    startY: kpiY + 68,
    margin: { left: marginX, right: marginX, bottom: 70 },
    head: [['Date', 'Brand / Show', 'Episodes', 'Duration', 'Rate', 'Line Total']],
    body: bodyRows,
    foot: [
      [
        'GRAND TOTAL',
        `${data.items.length} ${data.items.length === 1 ? 'entry' : 'entries'}`,
        `${data.totalEpisodes} eps`,
        data.totalDurationClock,
        data.pricingUnitLabel,
        formatCurrencyPdf(data.grandTotal, data.currency),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [24, 24, 27],
      lineColor: [228, 228, 231],
      lineWidth: 0.5,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [18, 18, 22],
      textColor: [229, 247, 59],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    footStyles: {
      fillColor: [18, 18, 22],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 122 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 52, halign: 'right' },
      4: { cellWidth: 74, halign: 'right' },
      5: { cellWidth: 76, halign: 'right', fontStyle: 'bold' },
    },
    rowPageBreak: 'avoid',
  });

  // Optional UPI / Payment Note box below table
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ??
    kpiY + 140;

  if (data.paymentNote && finalY + 52 < pageHeight - 36) {
    doc.setFillColor(246, 247, 249);
    doc.setDrawColor(224, 226, 232);
    doc.roundedRect(marginX, finalY + 14, pageWidth - marginX * 2, 40, 8, 8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(95, 110, 0);
    doc.text('PAYMENT / UPI DETAILS', marginX + 12, finalY + 29);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    doc.text(data.paymentNote, marginX + 12, finalY + 45);
  }

  // Page Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 130);
    doc.text(
      `FrameLog Invoice ${data.invoiceNumber} · ${data.creatorName}`,
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 22, {
      align: 'right',
    });
  }

  doc.save(filename);
  return filename;
}

/**
 * Pure WhatsApp Billing Summary formatter ready for 1-tap client sharing.
 */
export function buildInvoiceWhatsAppText(data: InvoiceDocumentData): string {
  const divider = '━━━━━━━━━━━━━━';
  const lines: string[] = [
    `*INVOICE — ${data.invoiceNumber}*`,
    `*From:* ${data.creatorName}`,
  ];

  if (data.clientName) {
    lines.push(`*Bill To:* ${data.clientName}`);
  }

  lines.push(`*Period:* ${data.rangeLabel}`);
  if (data.brandLabel !== 'All Brands') {
    lines.push(`*Brand:* ${data.brandLabel}`);
  }
  lines.push(divider);

  if (data.items.length === 0) {
    lines.push('No billable entries in this period.');
  } else {
    for (const item of data.items) {
      const amount = formatCurrency(item.lineTotal, data.currency);
      lines.push(
        `• ${item.date} | *${item.brand}* — ${item.show} (${item.episodesLabel}) · ${item.durationFormatted} → *${amount}*`
      );
    }
  }

  lines.push(divider);
  lines.push(`*Total Episodes:* ${data.totalEpisodes}`);
  lines.push(`*Total Duration:* ${data.totalDurationClock}`);
  lines.push(`*Rate:* ${data.effectiveRateSummary}`);
  lines.push(`*Grand Total:* *${formatCurrency(data.grandTotal, data.currency)}*`);

  if (data.paymentNote) {
    lines.push('');
    lines.push(`*Payment / UPI:* ${data.paymentNote}`);
  }

  return lines.join('\n');
}
