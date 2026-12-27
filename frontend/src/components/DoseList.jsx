import React from 'react';
import { DOSE_NOTICE, amountFor, hasMaterialDose } from '../utils/describeDose';

// The main amount in bold, and a second one below it
const describeAmounts = (dose) => {
  if (dose.kind === 'dose') return [`${amountFor(dose, 1)} per liter`, `${amountFor(dose, 100)} per 100 L`];
  if (dose.kind === 'removal') return [`Remove at least ${dose.removalPercent}%`, `${amountFor(dose, 1)} per liter`];
  return [];
};

// Shows how much of each treatment material the sample needs
export const DoseList = ({ doses }) => {
  if (!doses?.length) return null;
  return (
    <div className="pt-4 border-t border-slate-200">
      <h3 className="text-sm font-bold text-slate-900">Estimated amounts</h3>
      <ul className="divide-y divide-slate-100">
        {doses.map((dose) => {
          const [mainAmount, secondAmount] = describeAmounts(dose);
          return (
            <li key={dose.problem} className="py-3 text-xs text-slate-500">
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                <div>
                  <p>{dose.problem}</p>
                  <p className="text-sm font-semibold text-slate-900">{dose.material}</p>
                </div>
                {mainAmount && (
                  <div className="ml-auto text-right">
                    <p className="text-sm font-bold text-slate-900">{mainAmount}</p>
                    <p>{secondAmount}</p>
                  </div>
                )}
              </div>
              <p className="mt-1">{dose.note}</p>
            </li>
          );
        })}
      </ul>
      {hasMaterialDose({ doses }) && (
        <p className="text-xs p-3 rounded-lg border bg-amber-50 border-amber-200 text-amber-900">{DOSE_NOTICE}</p>
      )}
    </div>
  );
};
