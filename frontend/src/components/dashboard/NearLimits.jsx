import React from 'react';
import { Card } from '../ui/Card';
import { StationLink } from './StationLink';

const VISIBLE_COUNT = 6;

// Early warning: values that are still allowed but could break their limit next
export const NearLimits = ({ stations }) => {
  const warnings = stations
    .flatMap(({ location, latest }) => latest.nearLimits.map((nearLimit) => ({ location, ...nearLimit })))
    .sort((a, b) => b.closeness - a.closeness);

  return (
    <Card title="Close to a limit" description="Still allowed in the latest sample, but could become a problem">
      {warnings.length === 0 ? (
        <p className="text-sm text-slate-600">No value is close to its limit.</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {warnings.slice(0, VISIBLE_COUNT).map(({ location, key, label, value, limit, limitType, unit }) => (
            <li key={`${location}-${key}`} className="py-2 first:pt-0 flex justify-between gap-3">
              <StationLink name={location} />
              <span className="text-right text-slate-600">
                <span className="font-semibold text-slate-900">{label} {Number(value.toFixed(4))}</span>
                {` (${limitType} ${limit}${unit && ` ${unit}`})`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {warnings.length > VISIBLE_COUNT && (
        <p className="mt-2 text-xs text-slate-500">
          And {warnings.length - VISIBLE_COUNT} more. Open a station to see its values against the limits.
        </p>
      )}
    </Card>
  );
};
