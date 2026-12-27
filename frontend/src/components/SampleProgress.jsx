import React from 'react';
import { ArrowRight } from 'lucide-react';
import { StatusBadge } from './dashboard/StatusBadge';
import { formatDateTime } from '../utils/exportRecords';

const LAST_SHOWN = 4;

// All samples of one problem in order, e.g. Critical → Moderate → Safe: one problem, not three
export const SampleProgress = ({ samples }) => {
  if (!samples?.length) return null;
  const [first, ...later] = samples;
  const hiddenCount = Math.max(0, later.length - LAST_SHOWN);
  return (
    <div>
      <p className="font-semibold text-slate-800">
        {later.length === 0 ? 'No new sample since the problem started' : `${samples.length} samples of this problem, oldest first`}
      </p>
      <ol className="mt-1 flex flex-wrap items-center gap-1.5">
        {[first, ...later.slice(hiddenCount)].map((sample, index) => (
          <li key={`${sample.timestamp}-${index}`} className="flex items-center gap-1.5" title={formatDateTime(sample.timestamp)}>
            {index > 0 && <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />}
            {index === 1 && hiddenCount > 0 && <span className="text-slate-500">{hiddenCount} more</span>}
            <StatusBadge status={sample.riskStatus} />
          </li>
        ))}
      </ol>
    </div>
  );
};
