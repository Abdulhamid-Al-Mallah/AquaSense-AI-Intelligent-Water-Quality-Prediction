import React, { useState } from 'react';
import apiClient from '../services/api';
import { EnteredCount, PresetSelect } from './SampleFormTools';
import { SampleFields } from './SampleFields';
import { Message } from './ui/Page';
import { StatusBadge } from './dashboard/StatusBadge';
import { describeSampleResult } from '../utils/describeSample';
import { DEMO_PRESET_SAMPLES, EMPTY_SAMPLE } from '../utils/samplePresets';

// Enters a new sample of one station: analyze first, check the result, then save
export const StationSampleForm = ({ station, onSaved }) => {
  const [values, setValues] = useState(EMPTY_SAMPLE);
  const [result, setResult] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [formError, setFormError] = useState('');

  // A result belongs to the values it was calculated from, so any change removes it
  const replaceValues = (newValues) => {
    setValues(newValues);
    setResult(null);
    setFormError('');
  };

  const run = async (action, fallbackMessage) => {
    setIsBusy(true);
    setFormError('');
    try {
      await action();
    } catch (error) {
      setFormError(error.response?.data?.error || fallbackMessage);
    } finally {
      setIsBusy(false);
    }
  };

  const handleAnalyze = (event) => {
    event.preventDefault();
    run(async () => {
      const response = await apiClient.post('/predict/simulate', { ...values, location: station });
      setResult(response.data.data);
    }, 'The sample could not be analyzed.');
  };

  const handleSave = () =>
    run(async () => {
      await apiClient.post('/predict/batch', { samples: [result] });
      setValues(EMPTY_SAMPLE);
      setResult(null);
      await onSaved(result);
    }, 'The sample could not be saved.');

  return (
    <form onSubmit={handleAnalyze} className="space-y-4">
      <PresetSelect onSelect={(key) => replaceValues({ ...DEMO_PRESET_SAMPLES[key].data, location: '', alkalinity: '' })} />
      <EnteredCount values={values} onClear={() => replaceValues(EMPTY_SAMPLE)} />
      <fieldset disabled={isBusy} className="space-y-4">
        <SampleFields values={values} onChange={(key, text) => replaceValues({ ...values, [key]: text === '' ? '' : Number(text) })} />
      </fieldset>

      {formError && <Message>{formError}</Message>}

      {result ? (
        <div role="status" className="inset bg-slate-50 space-y-3 text-sm text-slate-700">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-900">Result of the new sample:</span>
            <StatusBadge status={result.riskStatus} />
          </div>
          <p>{describeSampleResult(result)}</p>
          <button
            type="button"
            onClick={handleSave}
            disabled={isBusy}
            className="w-full btn-primary"
          >
            {isBusy ? 'Saving...' : 'Save this sample'}
          </button>
          <p className="text-xs text-slate-500">Not saved yet. To correct a value, change it above and analyze again.</p>
        </div>
      ) : (
        <button
          type="submit"
          disabled={isBusy}
          className="w-full btn-primary"
        >
          {isBusy ? 'Analyzing...' : 'Analyze sample'}
        </button>
      )}
    </form>
  );
};
