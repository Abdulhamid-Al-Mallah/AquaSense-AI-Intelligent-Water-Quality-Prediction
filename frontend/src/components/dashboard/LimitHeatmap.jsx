import React from 'react';
import { Card } from '../ui/Card';
import { StationLink } from './StationLink';

const COLUMNS = [
  ['ph', 'pH'],
  ['turbidity', 'Turbidity'],
  ['do', 'Oxygen'],
  ['bod', 'BOD'],
  ['lead', 'Lead'],
  ['mercury', 'Mercury'],
  ['arsenic', 'Arsenic']
];

// One hue from light to dark. Every cell also shows its number, so color is never the only signal.
const LEVELS = [
  { from: 75, label: '75% or more', style: 'bg-sky-800 text-white' },
  { from: 50, label: '50 – 74%', style: 'bg-sky-600 text-white' },
  { from: 25, label: '25 – 49%', style: 'bg-sky-300 text-slate-900' },
  { from: 0.1, label: 'Under 25%', style: 'bg-sky-100 text-slate-900' },
  { from: 0, label: 'None', style: 'bg-slate-50 text-slate-500' }
];

const findLevel = (rate) => LEVELS.find(({ from }) => rate >= from);

// Shows exactly which measurement is the problem at which station
export const LimitHeatmap = ({ stations }) => (
  <Card title="Where each problem is" description="Share of a station's samples that are outside each limit">
    <div className="overflow-auto max-h-96">
      <table className="w-full text-sm border-separate border-spacing-0.5">
        <thead>
          <tr className="text-xs font-semibold text-slate-600">
            <th className="p-2 text-left sticky top-0 bg-white">Station</th>
            {COLUMNS.map(([key, label]) => <th key={key} className="p-2 sticky top-0 bg-white">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {stations.map(({ location, total, exceededRates }) => (
            <tr key={location}>
              <th className="p-2 text-left whitespace-nowrap"><StationLink name={location} /></th>
              {COLUMNS.map(([key, label]) => (
                <td
                  key={key}
                  title={`${location}, ${label}: ${exceededRates[key]}% of ${total} samples outside the limit`}
                  className={`p-2 text-center font-semibold rounded ${findLevel(exceededRates[key]).style}`}
                >
                  {Math.round(exceededRates[key])}%
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <ul className="flex flex-wrap gap-4 mt-3 text-xs text-slate-600">
      {[...LEVELS].reverse().map(({ label, style }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={`w-3 h-3 rounded-sm border border-slate-200 ${style}`}></span>
          <span>{label}</span>
        </li>
      ))}
    </ul>
  </Card>
);
