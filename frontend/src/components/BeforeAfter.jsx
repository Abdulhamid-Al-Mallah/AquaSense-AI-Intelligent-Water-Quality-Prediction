import React from 'react';

const RESULTS = {
  fixed: { label: 'Fixed', color: 'text-emerald-700' },
  outside: { label: 'Still outside', color: 'text-rose-700' },
  new: { label: 'New problem', color: 'text-rose-700' }
};

const formatValue = (value) => Number(value.toFixed(4));

// Compares the worst values of a problem with its newest sample
export const BeforeAfter = ({ comparison }) => (
  <div className="overflow-x-auto">
    <table className="data-table">
      <caption className="sr-only">Measurements before and after treatment</caption>
      <thead>
        <tr>
          <th>Measurement</th>
          <th className="text-right">Worst before</th>
          <th className="text-right">Newest</th>
          <th>Result</th>
        </tr>
      </thead>
      <tbody>
        {comparison.parameters.map(({ key, label, limit, before, after, result }) => (
          <tr key={key} className="align-top">
            <td>
              <span className="font-semibold text-slate-800">{label}</span>
              <span className="block text-xs text-slate-500">limit {limit}</span>
            </td>
            <td className="text-right">{formatValue(before)}</td>
            <td className="text-right font-semibold text-slate-900">{formatValue(after)}</td>
            <td className={`font-semibold ${RESULTS[result].color}`}>{RESULTS[result].label}</td>
          </tr>
        ))}
        <tr>
          <td className="font-semibold text-slate-800">Score</td>
          <td className="text-right">{comparison.score.before.toFixed(1)}%</td>
          <td className="text-right font-semibold text-slate-900">{comparison.score.after.toFixed(1)}%</td>
          <td />
        </tr>
      </tbody>
    </table>
  </div>
);
