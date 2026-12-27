import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getChecks } from '../utils/explainResult';

// The three checks that decide the status of a sample
export const ResultChecks = ({ record }) => (
  <div className="text-left">
    <p className="text-sm font-bold text-slate-900">A sample is Safe only if all 3 checks pass</p>
    <ul className="mt-2 space-y-2 text-sm">
      {getChecks(record).map(({ name, isOk, text }) => (
        <li key={name} className="flex items-start gap-2">
          {isOk ? (
            <CheckCircle2 aria-label="Passed" className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle aria-label="Not passed" className="w-4 h-4 shrink-0 text-amber-600" />
          )}
          <span className={isOk ? 'text-slate-600' : 'font-bold text-slate-900'}>{text}</span>
        </li>
      ))}
    </ul>
  </div>
);
