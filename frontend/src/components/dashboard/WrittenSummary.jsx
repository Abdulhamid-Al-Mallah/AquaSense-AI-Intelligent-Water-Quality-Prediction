import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Card } from '../ui/Card';
import { labelSummary, summaryToText } from '../../utils/labelSummary';

// The figures of the period in one line per topic, ready to paste into a report or message
export const WrittenSummary = ({ sentences }) => {
  const [copyResult, setCopyResult] = useState('');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryToText(sentences));
      setCopyResult('Copied');
    } catch {
      setCopyResult('Copy failed');
    }
    setTimeout(() => setCopyResult(''), 2000);
  };

  return (
    <Card
      title="Summary"
      action={
        <button type="button" onClick={handleCopy} className="btn-secondary">
          {copyResult === 'Copied' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span aria-live="polite">{copyResult || 'Copy text'}</span>
        </button>
      }
    >
      <dl className="divide-y divide-slate-100 text-sm">
        {labelSummary(sentences).map(({ topic, text }) => (
          <div key={topic} className="py-2.5 first:pt-0 last:pb-0 sm:flex gap-6">
            <dt className="sm:w-32 shrink-0 font-semibold text-slate-900">{topic}</dt>
            <dd className="text-slate-700">{text}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
};
