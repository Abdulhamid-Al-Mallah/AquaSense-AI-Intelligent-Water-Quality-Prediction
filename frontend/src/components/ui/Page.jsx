import React from 'react';
import { RefreshCw } from 'lucide-react';

// The top of every page: an optional way back, the title, one line of help and the page actions
export const PageHeader = ({ back, title, badge, text, actions }) => (
  <header>
    {back && <div className="mb-2 flex flex-wrap gap-5 text-sm">{back}</div>}
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight break-words">{title}</h1>
          {badge}
        </div>
        {text && <p className="mt-1 text-sm text-slate-500">{text}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  </header>
);

const TONES = {
  error: 'bg-rose-50 border-rose-200 text-rose-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-900',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-900'
};

export const Message = ({ tone = 'error', children }) => (
  <p role={tone === 'error' ? 'alert' : 'status'} className={`p-3 rounded-lg border text-sm ${TONES[tone]}`}>{children}</p>
);

export const Loading = ({ children }) => <p className="py-24 text-center text-sm text-slate-500">{children}</p>;

export const EmptyCard = ({ children }) => <div className="card py-12 text-center text-sm text-slate-600">{children}</div>;

export const RefreshButton = ({ onClick, isLoading }) => (
  <button type="button" onClick={onClick} disabled={isLoading} className="btn-secondary">
    <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
    Refresh
  </button>
);
