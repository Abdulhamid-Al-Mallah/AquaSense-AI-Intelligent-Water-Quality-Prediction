import React, { useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import apiClient from '../services/api';
import { downloadCsv, downloadExcel } from '../utils/exportRecords';
import { PrintReport } from './PrintReport';

const FORMATS = [
  { key: 'excel', label: 'Excel', icon: FileSpreadsheet },
  { key: 'csv', label: 'CSV', icon: FileText },
  { key: 'pdf', label: 'PDF / Print', icon: Printer }
];

const SUMMARY_FIELDS = [
  'location', 'timestamp', 'ph', 'turbidity', 'do', 'bod', 'lead', 'mercury', 'arsenic',
  'drinkabilityScore', 'riskStatus', 'isAnomaly'
];

// The text is an extra: a report is still exported when it cannot be written
async function fetchWrittenSummary(records) {
  try {
    const { data } = await apiClient.post('/analytics/written-summary', {
      records: records.map((record) => Object.fromEntries(SUMMARY_FIELDS.map((field) => [field, record[field]]))),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
    });
    return data.data;
  } catch (error) {
    console.error('The report summary could not be written:', error.message);
    return [];
  }
}

// Exports records in the chosen format. getRecords may be async, e.g. to load every filtered page.
export const ExportButtons = ({ getRecords, description, rejected, disabled, hasWrittenSummary = false }) => {
  const [activeFormat, setActiveFormat] = useState(null);
  const [reportToPrint, setReportToPrint] = useState(null);
  const [exportError, setExportError] = useState('');

  const handleExport = async (format) => {
    setActiveFormat(format);
    setExportError('');
    try {
      const records = await getRecords();
      if (records.length === 0) throw new Error('There are no records to export.');
      if (format === 'csv') {
        downloadCsv(records);
        return;
      }
      const writtenSummary = hasWrittenSummary ? await fetchWrittenSummary(records) : [];
      if (format === 'excel') await downloadExcel(records, { description, rejected, writtenSummary });
      if (format === 'pdf') setReportToPrint({ records, writtenSummary });
    } catch (error) {
      setExportError(error.response?.data?.error || error.message || 'The export could not be completed.');
    } finally {
      setActiveFormat(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-500">Export:</span>
        {FORMATS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => handleExport(key)}
            disabled={disabled || activeFormat !== null}
            className="btn-secondary"
          >
            <Icon className="w-4 h-4" />
            <span>{activeFormat === key ? 'Preparing...' : label}</span>
          </button>
        ))}
      </div>
      {exportError && <p role="alert" className="mt-1.5 text-sm text-rose-700">{exportError}</p>}
      {reportToPrint && (
        <PrintReport
          records={reportToPrint.records}
          writtenSummary={reportToPrint.writtenSummary}
          description={description}
          rejected={rejected}
          onClose={() => setReportToPrint(null)}
        />
      )}
    </div>
  );
};
