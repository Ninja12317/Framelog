import type {
  ExportFilterConfig,
  UserProfileSettings,
  WorkLog,
} from '../types/workLog';
import {
  buildExportFilename,
  calculateFilteredSummary,
  describeExportScope,
  formatDurationClock,
  formatEpisodesBreakdown,
  formatFullDuration,
  formatReadableDate,
  getBrandBreakdown,
  groupLogsByDate,
  toLocalIsoDate,
} from './metrics';

function triggerDownload(blob: Blob, filename: string): void {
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

export function buildCsvString(logs: WorkLog[]): string {
  const headers = [
    'Date',
    'Brand',
    'Show',
    'Episodes Breakdown',
    'Episode Count',
    'Total Duration (MM:SS)',
    'Total Seconds',
    'Creations',
    'Corrections',
    'Extra Corrections',
    'Description',
  ];

  const rows = logs.map((log) => [
    log.date,
    log.brand,
    log.show,
    formatEpisodesBreakdown(log.episodes),
    log.episodes.length,
    formatDurationClock(log.totalDurationSeconds),
    log.totalDurationSeconds,
    log.creations,
    log.corrections,
    log.extraCorrections,
    log.description,
  ]);

  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

export function exportLogsToCsv(logs: WorkLog[], config: ExportFilterConfig): string {
  const filename = buildExportFilename(config, 'csv');
  const csv = buildCsvString(logs);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
  return filename;
}

export async function exportLogsToExcel(
  logs: WorkLog[],
  config: ExportFilterConfig,
  todayIso: string
): Promise<string> {
  const XLSX = await import('xlsx');
  const filename = buildExportFilename(config, 'xlsx');
  const scope = describeExportScope(config, todayIso);
  const workbook = XLSX.utils.book_new();

  // Sheet 1: Work Logs
  const logRows = logs.map((log) => ({
    Date: log.date,
    Brand: log.brand,
    Show: log.show,
    'Episodes Breakdown': formatEpisodesBreakdown(log.episodes),
    'Episode Count': log.episodes.length,
    'Total Duration (MM:SS)': formatDurationClock(log.totalDurationSeconds),
    'Total Seconds': log.totalDurationSeconds,
    Creations: log.creations,
    Corrections: log.corrections,
    'Extra Corrections': log.extraCorrections,
    Description: log.description,
  }));

  const logsSheet = XLSX.utils.json_to_sheet(logRows);
  logsSheet['!cols'] = [
    { wch: 13 },
    { wch: 14 },
    { wch: 22 },
    { wch: 30 },
    { wch: 14 },
    { wch: 20 },
    { wch: 14 },
    { wch: 32 },
    { wch: 28 },
    { wch: 28 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(workbook, logsSheet, 'Work Logs');

  // Sheet 2: Summary (Grouped by Brand & Grouped by Date)
  const summary = calculateFilteredSummary(logs);
  const brandStats = getBrandBreakdown(logs);
  const dateGroups = groupLogsByDate(logs);

  const summaryAoA: Array<Array<string | number>> = [
    ['FrameLog Production Summary'],
    ['Generated On', formatReadableDate(todayIso)],
    ['Selected Period', scope.rangeLabel],
    ['Platform Filter', scope.brandLabel],
    ['Duration Filter', scope.durationLabel],
    ['Total Duration', formatFullDuration(summary.totalSeconds)],
    ['Total Episodes', summary.episodeCount],
    ['Total Entries', summary.logCount],
    ['Active Days', summary.activeDays],
    [],
    ['Totals by Brand / Platform'],
    ['Brand', 'Entries', 'Episodes', 'Total Duration', 'Total Seconds', 'Share %'],
    ...brandStats.map((b) => [
      b.brand,
      b.logCount,
      b.episodeCount,
      formatFullDuration(b.totalSeconds),
      b.totalSeconds,
      `${b.sharePercent}%`,
    ]),
    [],
    ['Totals by Date'],
    ['Date', 'Entries', 'Episodes', 'Daily Total Duration', 'Total Seconds'],
    ...dateGroups.map((g) => [
      g.date,
      g.logs.length,
      g.episodeCount,
      formatFullDuration(g.totalSeconds),
      g.totalSeconds,
    ]),
  ];

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryAoA);
  summarySheet['!cols'] = [
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 16 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

  const arrayBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, filename);
  return filename;
}

export async function exportLogsToPdf(
  logs: WorkLog[],
  settings: UserProfileSettings,
  config: ExportFilterConfig,
  todayIso: string
): Promise<string> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const filename = buildExportFilename(config, 'pdf');
  const scope = describeExportScope(config, todayIso);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;

  const summary = calculateFilteredSummary(logs);
  const generatedLabel = formatReadableDate(toLocalIsoDate());

  // Obsidian Editorial Header Banner
  const headerHeight = 86;
  doc.setFillColor(12, 12, 15);
  doc.roundedRect(marginX, 28, pageWidth - marginX * 2, headerHeight, 12, 12, 'F');

  // Electric Volt Brand Accent
  doc.setFillColor(229, 247, 59);
  doc.roundedRect(marginX + 18, 44, 18, 22, 4, 4, 'F');
  doc.setFillColor(12, 12, 15);
  doc.rect(marginX + 24, 52, 12, 4, 'F');
  doc.rect(marginX + 24, 60, 12, 6, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('FrameLog', marginX + 46, 61);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(185, 185, 195);
  doc.text(
    `${settings.displayName}  |  ${settings.roleTitle}`,
    marginX + 46,
    80
  );

  doc.setFontSize(8);
  doc.setTextColor(145, 145, 158);
  doc.text(`Platform: ${scope.brandLabel}`, marginX + 46, 97);

  // Right-side header metadata: Selected Date Range + Duration Filter
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(229, 247, 59);
  doc.text(scope.rangeLabel, pageWidth - marginX - 16, 56, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(215, 215, 224);
  doc.text(
    `Duration Filter: ${scope.durationLabel}`,
    pageWidth - marginX - 16,
    74,
    { align: 'right' }
  );

  doc.setFontSize(8);
  doc.setTextColor(155, 155, 168);
  doc.text(`Generated ${generatedLabel}`, pageWidth - marginX - 16, 93, { align: 'right' });

  // Executive KPI Summary Box (3 columns)
  const kpiY = 128;
  const kpiW = (pageWidth - marginX * 2 - 20) / 3;
  const kpis = [
    { label: 'TOTAL OUTPUT DURATION', value: formatFullDuration(summary.totalSeconds) },
    { label: 'TOTAL EPISODES', value: `${summary.episodeCount} Episodes` },
    {
      label: 'ENTRIES & ACTIVE DAYS',
      value: `${summary.logCount} Entries · ${summary.activeDays} Days`,
    },
  ];

  kpis.forEach((kpi, i) => {
    const x = marginX + i * (kpiW + 10);
    doc.setFillColor(245, 246, 248);
    doc.setDrawColor(224, 226, 232);
    doc.roundedRect(x, kpiY, kpiW, 50, 8, 8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(105, 108, 118);
    doc.text(kpi.label, x + 12, kpiY + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(15, 15, 19);
    doc.text(kpi.value, x + 12, kpiY + 38);
  });

  // Auto-paginated Work Log Table
  const tableRows = logs.map((log) => {
    const notesParts: string[] = [];
    if (log.creations) notesParts.push(`Creations: ${log.creations}`);
    if (log.corrections) notesParts.push(`Corrections: ${log.corrections}`);
    if (log.extraCorrections) notesParts.push(`Extra: ${log.extraCorrections}`);
    if (log.description) notesParts.push(`Notes: ${log.description}`);

    return [
      log.date,
      log.brand,
      log.show,
      formatEpisodesBreakdown(log.episodes),
      formatDurationClock(log.totalDurationSeconds),
      notesParts.join('\n') || '—',
    ];
  });

  autoTable(doc, {
    startY: kpiY + 66,
    margin: { left: marginX, right: marginX, bottom: 48 },
    head: [['Date', 'Brand', 'Show', 'Episodes', 'Total', 'Creations / Revisions / Notes']],
    body:
      tableRows.length > 0
        ? tableRows
        : [['—', '—', 'No logs in selected range', '—', '00:00', '—']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [24, 24, 27],
      lineColor: [228, 228, 231],
      lineWidth: 0.5,
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [18, 18, 22],
      textColor: [229, 247, 59],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 60 },
      2: { cellWidth: 78 },
      3: { cellWidth: 100 },
      4: { cellWidth: 46, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 'auto' },
    },
    rowPageBreak: 'avoid',
  });

  // Footer with Page Numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 130);
    doc.text(
      `FrameLog Production Report · ${settings.displayName}`,
      marginX,
      pageHeight - 22
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 22,
      { align: 'right' }
    );
  }

  doc.save(filename);
  return filename;
}
