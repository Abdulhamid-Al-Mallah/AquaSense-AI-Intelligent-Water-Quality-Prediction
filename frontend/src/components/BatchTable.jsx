import React, { useEffect, useRef, useState } from 'react';
import { Pagination } from './Pagination';

const PAGE_SIZE = 10;

const STATUS_STYLES = {
  Safe: 'bg-emerald-100 text-emerald-800',
  Moderate: 'bg-amber-100 text-amber-800',
  Critical: 'bg-rose-100 text-rose-800',
  Skipped: 'bg-slate-200 text-slate-700'
};

// Accepts both the app's field names and the original dataset column names
const MEASUREMENTS = [
  { label: 'pH', keys: ['ph', 'pH'] },
  { label: 'Turbidity', keys: ['turbidity', 'Turbidity (NTU)', 'Turbidity'] },
  { label: 'Temp', keys: ['temperature', 'Temperature (°C)', 'Temperature'] },
  { label: 'DO', keys: ['do', 'DO (mg/L)', 'DO'] },
  { label: 'BOD', keys: ['bod', 'BOD (mg/L)', 'BOD'] },
  { label: 'Lead', keys: ['lead', 'Lead (mg/L)', 'Lead'] },
  { label: 'Mercury', keys: ['mercury', 'Mercury (mg/L)', 'Mercury'] },
  { label: 'Arsenic', keys: ['arsenic', 'Arsenic (mg/L)', 'Arsenic'] }
];

const readMeasurement = (sample, keys) => {
  const matchingKey = keys.find((key) => sample?.[key] !== undefined && sample[key] !== null);
  return matchingKey ? String(sample[matchingKey]) : '—';
};

// Pairs every uploaded sample with its analyzed record or its rejection reason
function buildRows(samples, results) {
  const errorByRow = new Map((results?.rejected || []).map((item) => [item.row, item.error]));
  let nextRecord = 0;
  return samples.map((sample, index) => {
    const rowNumber = index + 1;
    const error = errorByRow.get(rowNumber);
    const record = results && !error ? results.records[nextRecord++] : null;
    return { rowNumber, sample, error, record };
  });
}

// Lists every uploaded sample and, after analysis, its percentage and the overall result
export const BatchTable = ({ samples, results, selectedRecord, onSelectRecord }) => {
  const [page, setPage] = useState(1);
  const panelRef = useRef(null);

  useEffect(() => setPage(1), [samples]);

  // Bring the percentages into view when an analysis finishes
  const analyzedRecords = results?.records;
  useEffect(() => {
    if (analyzedRecords) panelRef.current?.scrollIntoView({ block: 'start' });
  }, [analyzedRecords]);

  const rows = buildRows(samples, results);
  const visibleRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  let summary = null;
  if (results) {
    const { records, rejected } = results;
    const countByStatus = (status) => records.filter((record) => record.riskStatus === status).length;
    const average = records.reduce((total, record) => total + record.drinkabilityScore, 0) / records.length;
    summary = [
      { label: 'Overall average', value: `${average.toFixed(2)}%`, color: 'text-sky-600' },
      { label: 'Analyzed', value: records.length, color: 'text-slate-900' },
      { label: 'Skipped', value: rejected.length, color: 'text-slate-500' },
      { label: 'Safe', value: countByStatus('Safe'), color: 'text-emerald-600' },
      { label: 'Moderate', value: countByStatus('Moderate'), color: 'text-amber-600' },
      { label: 'Critical', value: countByStatus('Critical'), color: 'text-rose-600' }
    ];
  }

  return (
    <div ref={panelRef} className="space-y-3 scroll-mt-4">
      <div>
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          {results ? 'Batch Results' : 'Batch Preview'} ({samples.length} samples)
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {results
            ? 'Select a sample to see its warnings and treatment. Skipped samples are not in the average.'
            : 'Analyze the batch to calculate the percentage of each sample.'}
        </p>
      </div>

      {summary && (
        <div className="grid grid-cols-3 gap-2 text-center">
          {summary.map((item) => (
            <div key={item.label} className="p-2 bg-slate-50 rounded-lg border border-slate-200">
              <p className="text-[10px] font-bold text-slate-500 uppercase">{item.label}</p>
              <p className={`text-base font-black ${item.color}`}>{item.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="p-2">#</th>
              <th className="p-2">Location</th>
              <th className="p-2 text-right">Percentage</th>
              <th className="p-2">Status</th>
              {MEASUREMENTS.map(({ label }) => (
                <th key={label} className="p-2 text-right">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleRows.map(({ rowNumber, sample, error, record }) => {
              const status = error ? 'Skipped' : record?.riskStatus;
              const location = record?.location || sample?.location || sample?.Location || 'N/A';
              return (
                <tr
                  key={rowNumber}
                  onClick={record ? () => onSelectRecord(record) : undefined}
                  className={`${record ? 'cursor-pointer' : ''} ${
                    record && record === selectedRecord ? 'bg-sky-50' : error ? 'bg-slate-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="p-2 text-slate-500">{rowNumber}</td>
                  <td className="p-2 font-semibold text-slate-800">
                    {record ? <button type="button" className="hover:underline">{location}</button> : location}
                    {error && <p className="font-normal text-rose-700 whitespace-normal min-w-[10rem]">{error}</p>}
                  </td>
                  <td className="p-2 text-right font-mono font-bold text-slate-900">
                    {record ? `${record.drinkabilityScore.toFixed(2)}%` : '—'}
                  </td>
                  <td className="p-2">
                    {status ? (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLES[status]}`}>{status}</span>
                    ) : (
                      '—'
                    )}
                    {record?.isAnomaly && <span className="ml-1.5 text-[10px] font-semibold text-amber-700">Anomaly</span>}
                  </td>
                  {MEASUREMENTS.map(({ label, keys }) => (
                    <td key={label} className="p-2 text-right font-mono text-slate-600">{readMeasurement(sample, keys)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination page={page} pageSize={PAGE_SIZE} totalItems={samples.length} onPageChange={setPage} />
    </div>
  );
};
