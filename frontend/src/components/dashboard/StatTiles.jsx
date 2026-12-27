import React from 'react';
import { StatCard } from '../ui/Card';

// Shows the change against the previous period. Color says whether the change is good.
const Delta = ({ current, previous, unit = '', higherIsBetter }) => {
  const change = Number((current - previous).toFixed(1));
  if (change === 0) return <span className="text-slate-500">No change vs previous period</span>;
  const isNeutral = higherIsBetter === undefined;
  const isGood = change > 0 === higherIsBetter;
  const color = isNeutral ? 'text-slate-600' : isGood ? 'text-emerald-700' : 'text-rose-700';
  return (
    <span className="text-slate-500">
      <span className={`font-bold ${color}`}>
        {change > 0 ? '▲ +' : '▼ −'}
        {Math.abs(change)}
        {unit}
      </span>{' '}
      vs previous period
    </span>
  );
};

export const StatTiles = ({ summary, previous }) => {
  const tiles = [
    {
      label: 'Stations needing action',
      value: `${summary.stationsNeedingAttention} of ${summary.stationCount}`,
      note: 'Latest sample is not safe'
    },
    { label: 'Within limits', key: 'complianceRate', unit: '%', deltaUnit: ' pts', higherIsBetter: true },
    { label: 'Critical samples', key: 'critical', higherIsBetter: false },
    { label: 'Anomalies', key: 'anomalies', higherIsBetter: false },
    { label: 'Average score', key: 'averageScore', unit: '%', deltaUnit: ' pts', higherIsBetter: true },
    { label: 'Samples tested', key: 'total' }
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {tiles.map(({ label, value, note, key, unit = '', deltaUnit, higherIsBetter }) => (
        <StatCard key={label} label={label} value={value ?? `${summary[key]}${unit}`}>
          {note ||
            (previous ? (
              <Delta current={summary[key]} previous={previous[key]} unit={deltaUnit} higherIsBetter={higherIsBetter} />
            ) : (
              'No earlier period to compare'
            ))}
        </StatCard>
      ))}
    </div>
  );
};
