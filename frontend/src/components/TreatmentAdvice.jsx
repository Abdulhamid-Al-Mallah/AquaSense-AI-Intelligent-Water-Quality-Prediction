import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DoseList } from './DoseList';

// The alerts, treatment steps and material amounts that belong to one result
export const TreatmentAdvice = ({ record }) => {
  const { warnings = [], recommendations = [], doses } = record;
  // The advisor returns one "all parameters comply" message when nothing is wrong
  const hasAlerts = !warnings[0]?.startsWith('All chemical and physical parameters comply');
  const AlertIcon = hasAlerts ? AlertTriangle : CheckCircle2;
  return (
    <section className="card space-y-5">
      <h2 className="card-title">What to Do</h2>
      {warnings.length > 0 && (
        <ul className="space-y-2 text-sm text-slate-700">
          {warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-2">
              <AlertIcon className={`w-4 h-4 shrink-0 mt-0.5 ${hasAlerts ? 'text-rose-600' : 'text-emerald-600'}`} />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      )}
      {recommendations.length > 0 && (
        <ol className="pt-4 border-t border-slate-200 space-y-3">
          {recommendations.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm leading-relaxed text-slate-700">
              <span className="shrink-0 w-6 h-6 rounded-full bg-sky-100 text-sky-800 text-xs font-bold flex items-center justify-center">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}
      <DoseList doses={doses} />
    </section>
  );
};
