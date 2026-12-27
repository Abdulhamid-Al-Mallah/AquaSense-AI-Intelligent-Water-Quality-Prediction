import React from 'react';
import { Card } from '../ui/Card';

// Which measurement causes most of the problems
export const ExceededLimits = ({ parameters }) => (
  <Card title="Most exceeded limits" description="Share of samples outside each limit">
    <ul className="space-y-3">
      {parameters.map(({ key, label, limit, limitType, count, percentage }) => (
        <li key={key} title={`${count} samples outside the ${limitType} of ${limit}`}>
          <div className="flex justify-between text-sm mb-1">
            <span className="font-semibold text-slate-700">
              {label} <span className="font-normal text-slate-500">({limitType} {limit})</span>
            </span>
            <span className="font-bold text-slate-900">{percentage}%</span>
          </div>
          <div className="h-2 bg-sky-50 rounded">
            <div className="h-2 bg-sky-600 rounded-r" style={{ width: `${percentage}%` }}></div>
          </div>
        </li>
      ))}
    </ul>
  </Card>
);
