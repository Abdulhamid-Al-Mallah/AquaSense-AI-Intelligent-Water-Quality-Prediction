import React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ResultChecks } from './ResultChecks';
import { CRITICAL_BELOW, SAFE_FROM, checkLimits, explainResult } from '../utils/explainResult';

const STATUS_STYLES = {
  Safe: { box: 'bg-emerald-50 border-emerald-300 text-emerald-900', Icon: CheckCircle2 },
  Moderate: { box: 'bg-amber-50 border-amber-300 text-amber-900', Icon: AlertTriangle },
  Critical: { box: 'bg-rose-50 border-rose-300 text-rose-900', Icon: AlertOctagon }
};

// The score on a 0-100 line that shows where Critical, Moderate and Safe begin
const ScoreLine = ({ score }) => (
  <div>
    <div className="flex items-baseline justify-between gap-2">
      <p className="text-sm font-bold text-slate-900">Model score</p>
      <p className="whitespace-nowrap">
        <span className="text-2xl font-black text-slate-900">{score.toFixed(1)}</span>
        <span className="text-xs text-slate-500"> / 100</span>
      </p>
    </div>
    <div className="relative mt-3">
      <div className="flex h-2 gap-0.5 rounded-full overflow-hidden">
        <div className="bg-rose-400" style={{ width: `${CRITICAL_BELOW}%` }} />
        <div className="bg-amber-400" style={{ width: `${SAFE_FROM - CRITICAL_BELOW}%` }} />
        <div className="bg-emerald-500 flex-1" />
      </div>
      <div
        className="absolute -top-1 w-1.5 h-4 -ml-[3px] rounded-full bg-slate-900 ring-2 ring-white"
        style={{ left: `${Math.min(99, Math.max(1, score))}%` }}
      />
    </div>
    <div className="relative mt-1.5 h-4 text-xs text-slate-500">
      <span className="absolute left-0">0</span>
      <span className="absolute -translate-x-1/2" style={{ left: `${CRITICAL_BELOW}%` }}>{CRITICAL_BELOW}</span>
      <span className="absolute -translate-x-1/2" style={{ left: `${SAFE_FROM}%` }}>{SAFE_FROM}</span>
      <span className="absolute right-0">100</span>
    </div>
    <p className="text-xs text-slate-500">
      How much the values look like clean water. Higher is better, but the score does not decide alone.
    </p>
  </div>
);

// Answers in this order: what is the result, why, and which value caused it
export const ResultSummary = ({ record }) => {
  const { headline, reason } = explainResult(record);
  const { box, Icon } = STATUS_STYLES[record.riskStatus];

  return (
    <>
      <div className="card space-y-5">
        <div className={`p-4 rounded-lg border ${box}`}>
          <p className="text-xs font-semibold">Result</p>
          <p className="mt-1 flex items-start gap-2 text-lg font-black leading-tight">
            <Icon className="w-5 h-5 shrink-0 mt-0.5" />
            {headline}
          </p>
          <p className="mt-2 text-sm">{reason}</p>
        </div>
        <ResultChecks record={record} />
        <ScoreLine score={record.drinkabilityScore} />
      </div>

      <div className="card">
        <h2 className="card-title">Each value and its limit</h2>
        <ul className="mt-2 divide-y divide-slate-100 text-sm">
          {checkLimits(record).map(({ key, label, value, limitText, result, isOk }) => (
            <li key={key} className={`py-2 flex items-center justify-between gap-2 ${isOk ? '' : '-mx-2 px-2 rounded-lg bg-rose-50'}`}>
              <div>
                <p className="font-semibold text-slate-800">{label}: {value}</p>
                <p className="text-xs text-slate-500">Limit: {limitText}</p>
              </div>
              <span className={`whitespace-nowrap font-bold ${isOk ? 'text-emerald-700' : 'text-rose-700'}`}>{result}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
};
