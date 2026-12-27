import React from 'react';
import { BeforeAfter } from './BeforeAfter';
import { SampleProgress } from './SampleProgress';
import { Card } from './ui/Card';
import { formatDateTime } from '../utils/exportRecords';

const describeFixed = ({ parameters }) =>
  parameters.map(({ label, before, after }) => `${label} ${Number(before.toFixed(4))} → ${Number(after.toFixed(4))}`).join(', ') ||
  'No limit was exceeded, but the sample was unusual or its score was low';

// Earlier problems of the station, newest first, each with its samples and the change it needed
export const SolvedProblems = ({ problems }) => (
  <Card title={`Solved problems (${problems.length})`} description="A problem is solved by the first safe sample after it">
    <ul className="divide-y divide-slate-100 text-sm text-slate-600">
      {problems.map((problem) => {
        const solvedAt = problem.samples[problem.samples.length - 1].timestamp;
        return (
          <li key={problem.samples[0].timestamp} className="py-3 first:pt-0 space-y-2">
            <p><span className="font-semibold text-slate-800">Solved {formatDateTime(solvedAt)}:</span> {describeFixed(problem.comparison)}</p>
            <SampleProgress samples={problem.samples} />
            <details>
              <summary className="cursor-pointer font-semibold text-sky-700">Before and after</summary>
              <div className="mt-2"><BeforeAfter comparison={problem.comparison} /></div>
            </details>
          </li>
        );
      })}
    </ul>
  </Card>
);
