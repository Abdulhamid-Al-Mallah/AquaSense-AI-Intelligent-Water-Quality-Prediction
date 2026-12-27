import React, { useState } from 'react';
import { formatDateTime } from '../../utils/exportRecords';
import { daysSince } from '../../utils/sampleAge';
import { Card } from '../ui/Card';
import { StationLink } from './StationLink';

const VISIBLE_COUNT = 6;
const INTERVALS = [7, 14, 30];

// Finds stations nobody has sampled lately. It ignores the dashboard filters on purpose.
export const OverdueStations = ({ lastSamples }) => {
  const [minimumDays, setMinimumDays] = useState(INTERVALS[0]);

  const overdueStations = lastSamples
    .map((station) => ({ ...station, days: daysSince(station.lastSample) }))
    .filter(({ days }) => days >= minimumDays)
    .sort((a, b) => b.days - a.days);

  return (
    <Card title="Overdue for sampling" description="All stations, whatever period is selected above">
      <label className="flex items-center gap-2 text-sm text-slate-600 mb-3">
        <span>No sample for at least</span>
        <select
          value={minimumDays}
          onChange={(event) => setMinimumDays(Number(event.target.value))}
          className="input w-auto"
        >
          {INTERVALS.map((days) => <option key={days} value={days}>{days} days</option>)}
        </select>
      </label>
      {overdueStations.length === 0 ? (
        <p className="text-sm text-slate-600">Every station was sampled within the last {minimumDays} days.</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {overdueStations.slice(0, VISIBLE_COUNT).map(({ location, lastSample, days }) => (
            <li key={location} className="py-2 first:pt-0 flex justify-between gap-3">
              <StationLink name={location} />
              <span className="text-right text-slate-600">
                <span className="font-semibold text-slate-900">{days} days ago</span> ({formatDateTime(lastSample).slice(0, 10)})
              </span>
            </li>
          ))}
        </ul>
      )}
      {overdueStations.length > VISIBLE_COUNT && (
        <p className="mt-2 text-xs text-slate-500">And {overdueStations.length - VISIBLE_COUNT} more.</p>
      )}
    </Card>
  );
};
