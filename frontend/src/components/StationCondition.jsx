import React from 'react';
import { SampleProgress } from './SampleProgress';
import { describeReason, formatMeasurement } from '../utils/describeSample';

const Reading = ({ reading, limitText, color }) => (
  <div>
    <dt className="text-sm text-slate-500">{reading.label}</dt>
    <dd className={`text-xl font-bold ${color}`}>{formatMeasurement({ ...reading, label: '' })}</dd>
    <dd className="text-xs text-slate-500">{limitText}</dd>
  </div>
);

// What the latest sample says: each value outside its limit, then the ones that are close to it
export const StationCondition = ({ latest, problemSamples }) => {
  const { exceeded, nearLimits, riskStatus } = latest;
  return (
    <section aria-label="Condition now" className="card space-y-5">
      <h2 className="card-title">Condition now</h2>
      {exceeded.length === 0 && (
        <p className="text-sm text-slate-700">{riskStatus === 'Safe' ? 'All values are within their limits.' : `${describeReason(latest)}.`}</p>
      )}
      {exceeded.length + nearLimits.length > 0 && (
        <dl className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-x-6 gap-y-5">
          {exceeded.map((reading) => (
            <Reading
              key={reading.key}
              reading={reading}
              color="text-rose-700"
              limitText={`Too ${reading.direction === 'above' ? 'high, maximum' : 'low, minimum'} ${reading.limit}`}
            />
          ))}
          {nearLimits.map((reading) => (
            <Reading key={reading.key} reading={reading} color="text-slate-900" limitText={`Close to the ${reading.limitType}, ${reading.limit}`} />
          ))}
        </dl>
      )}
      {problemSamples?.length > 1 && (
        <div className="pt-4 border-t border-slate-100 text-sm text-slate-600"><SampleProgress samples={problemSamples} /></div>
      )}
    </section>
  );
};
