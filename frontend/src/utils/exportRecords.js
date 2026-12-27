// Turns analyzed water records into downloadable Excel and CSV files
import { summaryToText } from './labelSummary';
import { DOSE_NOTICE, describeDoses, hasMaterialDose } from './describeDose';

export const RISK_LEVELS = ['Critical', 'Moderate', 'Safe'];

const STATUS_COLORS = { Safe: '#d1fae5', Moderate: '#fef3c7', Critical: '#ffe4e6' };

// Text columns come last, so exported CSV files can be uploaded to the analyzer again
const COLUMNS = [
  { header: 'Timestamp', width: 18, value: (record) => new Date(record.timestamp) },
  { header: 'Location', width: 28, value: (record) => record.location },
  { header: 'pH', width: 8, format: '0.00', value: (record) => record.ph },
  { header: 'Turbidity (NTU)', width: 15, format: '0.00', value: (record) => record.turbidity },
  { header: 'Temperature (°C)', width: 16, format: '0.0', value: (record) => record.temperature },
  { header: 'DO (mg/L)', width: 11, format: '0.00', value: (record) => record.do },
  { header: 'BOD (mg/L)', width: 11, format: '0.00', value: (record) => record.bod },
  { header: 'Lead (mg/L)', width: 12, format: '0.0000', value: (record) => record.lead },
  { header: 'Mercury (mg/L)', width: 14, format: '0.0000', value: (record) => record.mercury },
  { header: 'Arsenic (mg/L)', width: 14, format: '0.0000', value: (record) => record.arsenic },
  { header: 'Alkalinity (mg/L as CaCO3)', width: 18, value: (record) => record.alkalinity ?? null },
  { header: 'Drinkability Score (%)', width: 21, format: '0.00', value: (record) => record.drinkabilityScore },
  { header: 'Risk Status', width: 12, value: (record) => record.riskStatus },
  { header: 'Anomaly', width: 10, value: (record) => (record.isAnomaly ? 'Yes' : 'No') },
  { header: 'Warnings', width: 60, wrap: true, value: (record) => (record.warnings || []).join('\n') },
  { header: 'Recommended Treatment', width: 60, wrap: true, value: (record) => (record.recommendations || []).join('\n') },
  { header: 'Estimated Amounts', width: 80, wrap: true, value: (record) => describeDoses(record).join('\n') }
];

const pad = (number) => String(number).padStart(2, '0');

export function formatDateTime(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function summarizeRecords(records) {
  const total = records.length;
  const times = records.map((record) => new Date(record.timestamp).getTime());
  const count = Object.fromEntries(
    RISK_LEVELS.map((level) => [level, records.filter((record) => record.riskStatus === level).length])
  );
  return {
    total,
    count,
    anomalies: records.filter((record) => record.isAnomaly).length,
    stations: new Set(records.map((record) => record.location)).size,
    averageScore: total ? records.reduce((sum, record) => sum + record.drinkabilityScore, 0) / total : 0,
    firstSample: total ? formatDateTime(times.reduce((a, b) => Math.min(a, b))) : '—',
    lastSample: total ? formatDateTime(times.reduce((a, b) => Math.max(a, b))) : '—'
  };
}

export function buildFileName(extension) {
  return `AquaSense_Report_${formatDateTime(new Date()).replace(' ', '_').replace(':', '-')}.${extension}`;
}

function toCsvCell(value) {
  if (value instanceof Date) return formatDateTime(value);
  if (typeof value === 'number') return String(value);
  let text = String(value ?? '').replace(/\n/g, ' | ');
  // Spreadsheet programs run text starting with these characters as a formula
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildCsv(records) {
  const rows = [
    COLUMNS.map((column) => column.header),
    ...records.map((record) => COLUMNS.map((column) => toCsvCell(column.value(record))))
  ];
  // The leading BOM lets Excel read Turkish and Arabic station names correctly
  return `\uFEFF${rows.map((row) => row.join(',')).join('\r\n')}`;
}

const headerCell = (value) => ({ value, fontWeight: 'bold', textColor: '#ffffff', backgroundColor: '#0369a1' });

function toExcelCell(column, record) {
  const value = column.value(record);
  if (value instanceof Date) {
    // Excel dates have no time zone, so shift to keep the local clock time shown in the app
    const localTime = new Date(value.getTime() - value.getTimezoneOffset() * 60000);
    return { value: localTime, type: Date, format: 'yyyy-mm-dd hh:mm', alignVertical: 'top' };
  }
  const cell = { value, alignVertical: 'top' };
  if (column.format) cell.format = column.format;
  if (column.wrap) cell.wrap = true;
  if (column.header === 'Risk Status') cell.backgroundColor = STATUS_COLORS[value];
  return cell;
}

function buildWorkbookSheets(records, { description, rejected = [], writtenSummary = [] }) {
  const summary = summarizeRecords(records);
  const summaryRows = [
    ['Generated', formatDateTime(new Date())],
    ['Contents', description],
    ['First sample', summary.firstSample],
    ['Last sample', summary.lastSample],
    ['Stations', summary.stations],
    ['Samples', summary.total],
    ...RISK_LEVELS.map((level) => [level, summary.count[level]]),
    ['Anomalies', summary.anomalies],
    ['Average drinkability score (%)', { value: summary.averageScore, format: '0.00' }],
    ...(rejected.length ? [['Skipped rows', rejected.length]] : []),
    ...(writtenSummary.length ? [['Written summary', { value: summaryToText(writtenSummary), wrap: true }]] : []),
    ...(records.some(hasMaterialDose)
      ? [['Treatment amounts', { value: DOSE_NOTICE, wrap: true }]]
      : []),
    ['Note', 'Decision-support output; not a laboratory certificate.']
  ];

  const sheets = [
    {
      sheet: 'Summary',
      columns: [{ width: 32 }, { width: 55 }],
      data: [
        [headerCell('AquaSense AI Report'), headerCell('')],
        ...summaryRows.map(([label, value]) => [
          { value: label, fontWeight: 'bold', alignVertical: 'top' },
          { ...(typeof value === 'object' ? value : { value }), align: 'left' }
        ])
      ]
    },
    {
      sheet: 'Samples',
      columns: COLUMNS.map(({ width }) => ({ width })),
      stickyRowsCount: 1,
      data: [
        COLUMNS.map((column) => headerCell(column.header)),
        ...records.map((record) => COLUMNS.map((column) => toExcelCell(column, record)))
      ]
    }
  ];

  if (rejected.length) {
    sheets.push({
      sheet: 'Skipped Rows',
      columns: [{ width: 10 }, { width: 70 }],
      data: [[headerCell('Row'), headerCell('Reason')], ...rejected.map(({ row, error }) => [{ value: row }, { value: error }])]
    });
  }
  return sheets;
}

export async function downloadExcel(records, details) {
  // Loaded on demand, so the Excel library does not slow down the first page load
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  await writeExcelFile(buildWorkbookSheets(records, details)).toFile(buildFileName('xlsx'));
}

export function downloadCsv(records) {
  const url = URL.createObjectURL(new Blob([buildCsv(records)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = buildFileName('csv');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
