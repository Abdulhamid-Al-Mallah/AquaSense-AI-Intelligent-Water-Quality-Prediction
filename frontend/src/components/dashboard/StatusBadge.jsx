import React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, MinusCircle } from 'lucide-react';

const STATUS = {
  Safe: { style: 'bg-emerald-100 text-emerald-800', icon: CheckCircle2 },
  Moderate: { style: 'bg-amber-100 text-amber-800', icon: AlertTriangle },
  Critical: { style: 'bg-rose-100 text-rose-800', icon: AlertOctagon },
  Skipped: { style: 'bg-slate-200 text-slate-700', icon: MinusCircle }
};

export const StatusBadge = ({ status }) => {
  const { style, icon: Icon } = STATUS[status];
  return (
    <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-bold ${style}`}>
      <Icon className="w-3 h-3" />
      <span>{status}</span>
    </span>
  );
};
