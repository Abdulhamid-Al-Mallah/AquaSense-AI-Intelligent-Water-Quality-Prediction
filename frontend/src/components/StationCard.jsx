import React from 'react';
import { ArrowRight } from 'lucide-react';
import { StationLink } from './dashboard/StationLink';
import { StatusBadge } from './dashboard/StatusBadge';
import { describeReason, formatMeasurement, sortBySeverity } from '../utils/describeSample';
import { formatDateTime } from '../utils/exportRecords';
import { describeAge } from '../utils/sampleAge';

const SAMPLE_COLORS = { Safe: 'bg-emerald-400', Moderate: 'bg-amber-400', Critical: 'bg-rose-500' };
const VISIBLE_PROBLEMS = 3;

const Chip = ({ children, color }) => <li className={`px-2.5 py-1 rounded-md text-xs font-medium ${color}`}>{children}</li>;

const Findings = ({ latest }) => {
  if (latest.exceeded.length > 0) {
    const problems = sortBySeverity(latest.exceeded);
    const hiddenCount = problems.length - VISIBLE_PROBLEMS;
    return (
      <ul aria-label="Values outside the limit" className="flex flex-wrap gap-1.5">
        {problems.slice(0, VISIBLE_PROBLEMS).map((problem) => (
          <Chip key={problem.key} color="bg-slate-100 text-slate-700">{formatMeasurement(problem)}</Chip>
        ))}
        {hiddenCount > 0 && <Chip color="text-slate-500">+{hiddenCount} more</Chip>}
      </ul>
    );
  }
  if (latest.riskStatus !== 'Safe') return <p className="text-slate-600">{describeReason(latest)}</p>;
  if (latest.nearLimits.length === 0) return <p className="text-slate-600">All values are within their limits</p>;
  return <p className="text-slate-600">Close to a limit: {latest.nearLimits.map(formatMeasurement).join(', ')}</p>;
};

// One station at a glance. The whole card opens the station.
export const StationCard = ({ station: { location, latest, recent = [], days, isOverdue } }) => (
  <article className="group relative card hover:border-sky-400 hover:shadow-md focus-within:ring-2 focus-within:ring-sky-500 transition text-sm flex flex-col gap-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-base break-words">
          <StationLink name={location} className="font-bold text-slate-900 outline-none after:absolute after:inset-0" />
        </h3>
        <p className="mt-0.5 text-xs text-slate-500" title={formatDateTime(latest.timestamp)}>
          Sampled {describeAge(days)}
          {isOverdue && <span className="font-semibold text-amber-700"> · new sample due</span>}
        </p>
      </div>
      <span className="shrink-0"><StatusBadge status={latest.riskStatus} /></span>
    </div>

    <Findings latest={latest} />

    <div className="mt-auto space-y-4">
      {recent.length > 1 && (
        <div>
          <p className="flex justify-between text-xs text-slate-500">
            <span>Last {recent.length} samples</span>
            <span>{recent.filter(({ riskStatus }) => riskStatus === 'Safe').length} safe</span>
          </p>
          <ol className="mt-1.5 flex gap-1">
            {recent.map((sample, index) => (
              <li key={index} className={`h-1.5 flex-1 rounded-full ${SAMPLE_COLORS[sample.riskStatus]}`}>
                <span className="sr-only">{sample.riskStatus}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      <p aria-hidden="true" className="flex items-center gap-1 text-sm font-semibold text-sky-700">
        {latest.riskStatus === 'Safe' ? 'Open station' : 'See the treatment'}
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
      </p>
    </div>
  </article>
);
