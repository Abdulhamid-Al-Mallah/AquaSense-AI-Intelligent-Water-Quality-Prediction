import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DOSE_NOTICE, describeDoses, hasMaterialDose } from '../utils/describeDose';
import { labelSummary } from '../utils/labelSummary';
import { RISK_LEVELS, buildFileName, formatDateTime, summarizeRecords } from '../utils/exportRecords';

const STATUS_STYLES = {
  Safe: 'bg-emerald-100 text-emerald-800',
  Moderate: 'bg-amber-100 text-amber-800',
  Critical: 'bg-rose-100 text-rose-800'
};

const MEASUREMENTS = [
  ['pH', 'ph'],
  ['Turbidity (NTU)', 'turbidity'],
  ['Temp (°C)', 'temperature'],
  ['DO (mg/L)', 'do'],
  ['BOD (mg/L)', 'bod'],
  ['Lead (mg/L)', 'lead'],
  ['Mercury (mg/L)', 'mercury'],
  ['Arsenic (mg/L)', 'arsenic']
];

// Long warning texts would add hundreds of pages to a large report
const MAX_DETAILED_SAMPLES = 50;

const formatNumber = (value) => String(Number(Number(value).toFixed(4)));

// A report that exists only on paper: it opens the print dialog, where it can be saved as PDF
export const PrintReport = ({ records, description, rejected = [], writtenSummary = [], onClose }) => {
  useEffect(() => {
    const originalTitle = document.title;
    document.title = buildFileName('pdf').replace('.pdf', ''); // Suggested PDF file name
    document.body.classList.add('printing-report');
    window.addEventListener('afterprint', onClose);
    const timer = setTimeout(() => window.print(), 100);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', onClose);
      document.body.classList.remove('printing-report');
      document.title = originalTitle;
    };
  }, []);

  const summary = summarizeRecords(records);
  const flaggedSamples = records
    .map((record, index) => ({ record, number: index + 1 }))
    .filter(({ record }) => records.length === 1 || record.riskStatus !== 'Safe');

  const summaryItems = [
    ['Samples', summary.total],
    ['Stations', summary.stations],
    ...RISK_LEVELS.map((level) => [level, summary.count[level]]),
    ['Anomalies', summary.anomalies],
    ['Average score', `${summary.averageScore.toFixed(2)}%`]
  ];

  return createPortal(
    <div className="print-report text-[10px] text-slate-800">
      <div className="flex justify-between items-end border-b-2 border-sky-700 pb-2 mb-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">AquaSense AI Water Quality Report</h1>
          <p>{description}</p>
        </div>
        <div className="text-right">
          <p>Generated: {formatDateTime(new Date())}</p>
          <p>Samples from {summary.firstSample} to {summary.lastSample}</p>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 mb-4 text-center">
        {summaryItems.map(([label, value]) => (
          <div key={label} className="border border-slate-300 rounded p-1.5">
            <p className="text-slate-500">{label}</p>
            <p className="text-sm font-bold">{value}</p>
          </div>
        ))}
      </div>

      {writtenSummary.length > 0 && (
        <section className="mb-4">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Summary</h2>
          <ul className="text-[11px] leading-relaxed">
            {labelSummary(writtenSummary).map(({ topic, text }) => <li key={topic}><strong>{topic}:</strong> {text}</li>)}
          </ul>
        </section>
      )}

      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-slate-100">
            {['#', 'Date', 'Station', ...MEASUREMENTS.map(([label]) => label), 'Score', 'Status'].map((label) => (
              <th key={label} className="border border-slate-300 p-1">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((record, index) => (
            <tr key={record._id || index}>
              <td className="border border-slate-300 p-1">{index + 1}</td>
              <td className="border border-slate-300 p-1 whitespace-nowrap">{formatDateTime(record.timestamp)}</td>
              <td className="border border-slate-300 p-1">{record.location}</td>
              {MEASUREMENTS.map(([label, key]) => (
                <td key={label} className="border border-slate-300 p-1">{formatNumber(record[key])}</td>
              ))}
              <td className="border border-slate-300 p-1">{record.drinkabilityScore.toFixed(2)}%</td>
              <td className={`border border-slate-300 p-1 font-bold ${STATUS_STYLES[record.riskStatus]}`}>
                {record.riskStatus}
                {record.isAnomaly && ' (anomaly)'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {flaggedSamples.length > 0 && (
        <section className="mt-4">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Warnings and Recommended Treatment</h2>
          {flaggedSamples.length > MAX_DETAILED_SAMPLES ? (
            <p>
              {flaggedSamples.length} samples need attention. Their details are in the Excel export; filter the
              records to {MAX_DETAILED_SAMPLES} samples or fewer to print them here.
            </p>
          ) : (
            flaggedSamples.map(({ record, number }) => (
              <div key={number} className="border border-slate-300 rounded p-2 mb-2">
                <h3 className="font-bold">
                  #{number} {record.location}: {record.riskStatus}
                </h3>
                <div className="grid grid-cols-2 gap-4 mt-1">
                  <ul className="list-disc pl-4">
                    {(record.warnings || []).map((warning) => <li key={warning}>{warning}</li>)}
                  </ul>
                  <ul className="list-disc pl-4">
                    {(record.recommendations || []).map((step) => <li key={step}>{step}</li>)}
                  </ul>
                </div>
                {record.doses?.length > 0 && (
                  <div className="mt-2 pt-1 border-t border-slate-200">
                    <h4 className="font-bold">Estimated amounts</h4>
                    <ul className="list-disc pl-4">
                      {describeDoses(record).map((line) => <li key={line}>{line}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            ))
          )}
          {flaggedSamples.length <= MAX_DETAILED_SAMPLES && flaggedSamples.some(({ record }) => hasMaterialDose(record)) && <p className="italic">{DOSE_NOTICE}</p>}
        </section>
      )}

      {rejected.length > 0 && (
        <section className="mt-4">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Skipped Rows ({rejected.length})</h2>
          <ul className="list-disc pl-4">
            {rejected.map(({ row, error }) => <li key={row}>Row {row}: {error}</li>)}
          </ul>
        </section>
      )}

      <div className="mt-4 pt-2 border-t border-slate-300 text-slate-500 flex justify-between items-end break-inside-avoid">
        <p>Generated by the AquaSense AI decision-support prototype (XGBoost); not a laboratory certificate.</p>
        <p className="w-48 mt-8 pt-1 border-t border-slate-400 text-center">Authorized Laboratory Analyst</p>
      </div>
    </div>,
    document.body
  );
};
