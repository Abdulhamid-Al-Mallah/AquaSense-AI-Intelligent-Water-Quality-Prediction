import React, { useEffect, useRef, useState } from 'react';
import { Pagination } from './Pagination';
import { StatusBadge } from './dashboard/StatusBadge';

const PAGE_SIZE = 10;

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
      { label: 'Overall average', value: `${average.toFixed(2)}%`, color: 'text-slate-900' },
      { label: 'Analyzed', value: records.length, color: 'text-slate-900' },
      { label: 'Skipped', value: rejected.length, color: 'text-slate-500' },
      { label: 'Safe', value: countByStatus('Safe'), color: 'text-emerald-700' },
      { label: 'Moderate', value: countByStatus('Moderate'), color: 'text-amber-700' },
      { label: 'Critical', value: countByStatus('Critical'), color: 'text-rose-700' }
    ];
  }

  return (
    <div ref={panelRef} className="space-y-3 scroll-mt-4">
      <div>
        <h3 className="card-title">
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
            <div key={item.label} className="inset">
              <p className="text-xs font-semibold text-slate-500">{item.label}</p>
              <p className={`text-lg font-black ${item.color}`}>{item.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="data-table whitespace-nowrap">
          <thead>
            <tr>
              <th>#</th>
              <th>Location</th>
              <th className="text-right">Model score</th>
              <th>Status</th>
              {MEASUREMENTS.map(({ label }) => (
                <th key={label} className="text-right">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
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
                  <td className="text-slate-500">{rowNumber}</td>
                  <td className="font-semibold text-slate-800">
                    {record ? <button type="button" className="hover:underline">{location}</button> : location}
                    {error && <p className="font-normal text-rose-700 whitespace-normal min-w-[10rem]">{error}</p>}
                  </td>
                  <td className="text-right font-bold text-slate-900">
                    {record ? `${record.drinkabilityScore.toFixed(2)}%` : '—'}
                  </td>
                  <td>
                    {status ? (
                      <StatusBadge status={status} />
                    ) : (
                      '—'
                    )}
                    {record?.isAnomaly && <span className="ml-1.5 text-xs font-semibold text-amber-700">Unusual values</span>}
                  </td>
                  {MEASUREMENTS.map(({ label, keys }) => (
                    <td key={label} className="text-right text-slate-600">{readMeasurement(sample, keys)}</td>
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
