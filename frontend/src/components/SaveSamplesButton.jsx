import React from 'react';
import { CheckCircle2, Save } from 'lucide-react';

// Analysis results stay on the page until this button stores them in the database
export const SaveSamplesButton = ({ label, isSaved, isSaving, disabled, hint, onSave }) => (
  <div>
    <button
      type="button"
      onClick={onSave}
      disabled={disabled || isSaved || isSaving}
      className={`w-full py-3 px-4 text-white font-bold rounded-lg text-sm transition-all flex items-center justify-center space-x-2 ${
        isSaved ? 'bg-emerald-700' : 'bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50'
      }`}
    >
      {isSaved ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
      <span>{isSaved ? 'Saved to Database' : isSaving ? 'Saving...' : label}</span>
    </button>
    {!isSaved && <p className="mt-1.5 text-xs text-center text-slate-500">{hint}</p>}
  </div>
);
