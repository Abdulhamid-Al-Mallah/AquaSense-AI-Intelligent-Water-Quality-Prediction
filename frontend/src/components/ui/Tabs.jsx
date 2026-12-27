import React from 'react';

// Switches between the views of a page. A tab can also show how many items it holds.
export const Tabs = ({ label, tabs, activeKey, onSelect }) => (
  <div role="group" aria-label={label} className="flex gap-6 border-b border-slate-200 overflow-x-auto">
    {tabs.map(({ key, label: tabLabel, count }) => (
      <button
        key={key}
        type="button"
        aria-pressed={key === activeKey}
        onClick={() => onSelect(key)}
        className={`pb-3 text-sm font-semibold whitespace-nowrap border-b-2 focus:outline-none focus-visible:bg-sky-50 ${
          key === activeKey ? 'border-sky-700 text-sky-700' : 'border-transparent text-slate-500 hover:text-slate-800'
        }`}
      >
        {tabLabel}
        {count !== undefined && <> <span className="font-normal text-slate-500">{count}</span></>}
      </button>
    ))}
  </div>
);
