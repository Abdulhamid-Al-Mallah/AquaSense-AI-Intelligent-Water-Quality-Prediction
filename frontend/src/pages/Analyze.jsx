import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FlaskConical, UploadCloud } from 'lucide-react';
import apiClient from '../services/api';
import { Card } from '../components/ui/Card';
import { EmptyCard, Message, PageHeader } from '../components/ui/Page';
import { StationInput } from '../components/ui/StationInput';
import { Tabs } from '../components/ui/Tabs';
import { BatchTable } from '../components/BatchTable';
import { SaveSamplesButton } from '../components/SaveSamplesButton';
import { ExportButtons } from '../components/ExportButtons';
import { TreatmentAdvice } from '../components/TreatmentAdvice';
import { ResultSummary } from '../components/ResultSummary';
import { parseSamplesCsv } from '../utils/parseSamplesCsv';
import { DEMO_PRESET_SAMPLES, EMPTY_SAMPLE } from '../utils/samplePresets';
import { stationPath } from '../components/dashboard/StationLink';
import { SampleFields } from '../components/SampleFields';
import { EnteredCount, PresetSelect } from '../components/SampleFormTools';

const TABS = [
  { key: 'manual', label: 'One sample' },
  { key: 'bulk', label: 'Many samples (CSV or JSON)' }
];

const SIMULATOR_SLIDERS = [
  { key: 'turbidity', label: 'Turbidity', unit: 'NTU', min: 0.5, max: 20, step: 0.1 },
  { key: 'lead', label: 'Lead', unit: 'mg/L', min: 0.0001, max: 0.03, step: 0.0005 },
  { key: 'mercury', label: 'Mercury', unit: 'mg/L', min: 0.00001, max: 0.01, step: 0.0002 },
  { key: 'do', label: 'Dissolved oxygen', unit: 'mg/L', min: 2, max: 10, step: 0.1 }
];

export const Analyze = () => {
  const [selectedTab, setSelectedTab] = useState('manual'); // 'manual' | 'bulk'

  // Manual Form Input State
  const [sampleFormData, setSampleFormData] = useState(EMPTY_SAMPLE);

  const locationInputRef = useRef(null);

  // Bulk JSON Upload & Paste State
  const [rawJsonText, setRawJsonText] = useState('');
  const [parsedBatchSamples, setParsedBatchSamples] = useState([]);
  const [batchParseError, setBatchParseError] = useState('');
  const [batchResults, setBatchResults] = useState(null); // { records, rejected, isSaved }

  // Latest manual analysis, kept separate from the database until it is saved
  const [manualAnalysis, setManualAnalysis] = useState(null); // { record, isSaved }
  const [isSaving, setIsSaving] = useState(false);

  // ML Prediction Execution State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [submissionError, setSubmissionError] = useState('');

  // What-If Treatment Simulator State
  const [treatmentSimulatorValues, setTreatmentSimulatorValues] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationResult, setSimulationResult] = useState(null);

  // Load 1-Click Preset
  const handleSelectPreset = (presetKey) => {
    // Clear the alkalinity, because it belonged to the previous sample
    setSampleFormData({ ...DEMO_PRESET_SAMPLES[presetKey].data, alkalinity: '' });
    setManualAnalysis(null);
  };

  // Empty the form and remove the old result, so nothing from the last sample is mixed with the new one
  const handleClearForm = () => {
    setSampleFormData(EMPTY_SAMPLE);
    setManualAnalysis(null);
    setPredictionResult(null);
    setSimulationResult(null);
    setTreatmentSimulatorValues(null);
    setSubmissionError('');
    locationInputRef.current?.focus();
  };

  const handleFormFieldChange = (fieldName, newValue) => {
    setManualAnalysis(null); // Edited values must be analyzed again before saving
    setSampleFormData((previousState) => ({
      ...previousState,
      [fieldName]: fieldName === 'location' ? newValue : (newValue === '' ? '' : Number(newValue))
    }));
  };

  // Submit Manual Single-Sample Form
  const handleManualFormSubmit = async (event) => {
    event.preventDefault();
    setIsAnalyzing(true);
    setSubmissionError('');
    setPredictionResult(null);
    setSimulationResult(null);
    setManualAnalysis(null);

    try {
      const response = await apiClient.post('/predict/simulate', sampleFormData);
      if (response.data?.success) {
        setPredictionResult(response.data.data);
        setManualAnalysis({ record: response.data.data, isSaved: false });
        setTreatmentSimulatorValues({ ...sampleFormData });
      }
    } catch (requestError) {
      const message = requestError.response?.data?.error || requestError.message || 'Analysis could not be completed.';
      setSubmissionError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Replace the batch and clear results that belonged to the previous one
  const loadBatchSamples = (samples) => {
    setParsedBatchSamples(samples);
    setBatchResults(null);
  };

  // Handle Uploading a .json or .csv file
  const handleFileUpload = (event) => {
    setBatchParseError('');
    const uploadedFile = event.target.files?.[0];
    if (!uploadedFile) return;
    loadBatchSamples([]); // A file that cannot be read must not leave the previous batch on the page
    setRawJsonText('');

    const fileName = uploadedFile.name.toLowerCase();
    const isCsv = fileName.endsWith('.csv');
    if (!isCsv && !fileName.endsWith('.json')) {
      setBatchParseError('Choose a .csv or .json file.');
      return;
    }

    const fileReader = new FileReader();
    fileReader.onload = (fileEvent) => {
      try {
        const textContent = fileEvent.target.result;
        if (isCsv) {
          const parsedRows = parseSamplesCsv(textContent);
          loadBatchSamples(parsedRows);
          setRawJsonText(JSON.stringify(parsedRows.slice(0, 5), null, 2) + `\n// ... (${parsedRows.length} total rows parsed from ${uploadedFile.name})`);
        } else {
          const parsedContent = JSON.parse(textContent);
          if (!Array.isArray(parsedContent)) {
            throw new Error('The uploaded JSON file must contain an array of sample objects.');
          }
          loadBatchSamples(parsedContent);
          setRawJsonText(JSON.stringify(parsedContent, null, 2));
        }
      } catch (parseError) {
        setBatchParseError(`File Read Error: ${parseError.message}`);
      }
    };
    fileReader.readAsText(uploadedFile);
  };

  // Handle Pasting raw JSON in textarea
  const handleJsonPaste = (text) => {
    setRawJsonText(text);
    setBatchParseError('');
    if (!text.trim()) {
      loadBatchSamples([]);
      return;
    }
    try {
      const parsedContent = JSON.parse(text);
      if (!Array.isArray(parsedContent)) {
        throw new Error('Pasted text must be a JSON array of sample objects.');
      }
      loadBatchSamples(parsedContent);
    } catch (parseError) {
      loadBatchSamples([]);
      setBatchParseError(parseError.message);
    }
  };

  // Show one batch sample in the result panel and load it into the simulator
  const handleSelectBatchRecord = (record) => {
    const { location, ph, turbidity, temperature, do: dissolvedOxygen, bod, lead, mercury, arsenic, alkalinity } = record;
    setSimulationResult(null);
    setPredictionResult(record);
    setTreatmentSimulatorValues({
      location, ph, turbidity, temperature, do: dissolvedOxygen, bod, lead, mercury, arsenic, alkalinity
    });
  };

  // Analyze the batch without saving it
  const handleBatchSubmit = async () => {
    if (parsedBatchSamples.length === 0) return;
    setIsAnalyzing(true);
    setSubmissionError('');
    setBatchResults(null);

    try {
      const response = await apiClient.post('/predict/batch/simulate', { samples: parsedBatchSamples });
      if (response.data?.success) {
        const { data: records, rejected = [] } = response.data;
        setBatchResults({ records, rejected, isSaved: false });
        handleSelectBatchRecord(records[0]);
      }
    } catch (requestError) {
      const message = requestError.response?.data?.error || requestError.message || 'Batch prediction failed.';
      setSubmissionError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Store analyzed samples. The server recalculates each score before saving it.
  const saveSamples = async (records, onSaved) => {
    setIsSaving(true);
    setSubmissionError('');
    try {
      const response = await apiClient.post('/predict/batch', { samples: records });
      onSaved(response.data.alreadySaved || 0);
    } catch (saveError) {
      setSubmissionError(saveError.response?.data?.error || 'The samples could not be saved.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveManualSample = () =>
    saveSamples([manualAnalysis.record], () =>
      setManualAnalysis((current) => (current === manualAnalysis ? { ...current, isSaved: true } : current))
    );

  const handleSaveBatch = () =>
    saveSamples(batchResults.records, (alreadySaved) =>
      setBatchResults((current) => (current === batchResults ? { ...current, isSaved: true, alreadySaved } : current))
    );

  // Re-run inference with adjusted simulator parameters
  const handleRunTreatmentSimulation = async () => {
    if (!treatmentSimulatorValues) return;
    setIsSimulating(true);

    try {
      const response = await apiClient.post('/predict/simulate', treatmentSimulatorValues);
      if (response.data?.success) {
        setSimulationResult(response.data.data);
      }
    } catch (simulationError) {
      setSubmissionError(simulationError.response?.data?.error || 'Simulation could not be completed.');
    } finally {
      setIsSimulating(false);
    }
  };

  const currentActiveDisplay = simulationResult || predictionResult;

  return (
    <div className="page">
      <PageHeader title="Lab & What-If Simulator" text="Enter one sample or upload many. Analyze, read the result, then save." />
      <Tabs label="Input" tabs={TABS} activeKey={selectedTab} onSelect={setSelectedTab} />
      {submissionError && <Message>{submissionError}</Message>}

      {/* Input on the left, result on the right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {selectedTab === 'manual' ? (
            <Card title="Sample values" description="Enter the 8 laboratory measurements">
              <div className="mb-4"><PresetSelect onSelect={handleSelectPreset} /></div>
              <form onSubmit={handleManualFormSubmit} className="space-y-5">
                <EnteredCount values={sampleFormData} onClear={handleClearForm} />

                <StationInput
                  label="Station"
                  inputRef={locationInputRef}
                  value={sampleFormData.location}
                  onChange={(name) => handleFormFieldChange('location', name)}
                  noMatchText="New station: it is added when you save the sample"
                  required
                />

                <SampleFields values={sampleFormData} onChange={handleFormFieldChange} />

                {/* The main button is always the next step: analyze first, then save */}
                <button type="submit" disabled={isAnalyzing} className={`w-full ${manualAnalysis ? 'btn-secondary' : 'btn-primary'}`}>
                  {isAnalyzing ? 'Analyzing...' : 'Analyze sample'}
                </button>
              </form>

              <div className="mt-3">
                <SaveSamplesButton
                  label="Save Sample to Database"
                  isSaved={Boolean(manualAnalysis?.isSaved)}
                  isSaving={isSaving}
                  disabled={!manualAnalysis}
                  hint={manualAnalysis ? 'Analyzed but not saved yet.' : 'Analyze the sample first, then save it.'}
                  onSave={handleSaveManualSample}
                />
                {manualAnalysis?.isSaved && (
                  <Link
                    to={stationPath(manualAnalysis.record.location)}
                    className="mt-3 w-full btn-secondary"
                  >
                    {manualAnalysis.record.riskStatus === 'Safe' ? 'Open this station' : 'See the treatment of this station'}
                  </Link>
                )}
                {manualAnalysis && (
                  <div className="mt-4">
                    <ExportButtons
                      getRecords={() => [manualAnalysis.record]}
                      description={`Single sample analysis: ${manualAnalysis.record.location}`}
                    />
                  </div>
                )}
              </div>
            </Card>
          ) : (
            <Card title="Upload many samples" description="Choose a CSV or JSON file, or paste a JSON array">
              <div className="space-y-6">
                <label className="block border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:bg-slate-50 cursor-pointer">
                  <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <span className="block text-sm font-semibold text-slate-700">Laboratory file (.csv or .json, up to 5 MB)</span>
                  <input
                    type="file"
                    accept=".csv, .json"
                    onClick={(event) => { event.target.value = ''; }} // The same file can be chosen again after a correction
                    onChange={handleFileUpload}
                    className="mt-3 max-w-full text-sm text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-solid file:border-slate-300 file:text-sm file:font-semibold file:bg-white file:text-slate-700"
                  />
                </label>

                {/* Paste JSON Textarea */}
                <div>
                  <div className="flex justify-between items-baseline">
                    <label htmlFor="raw-json" className="label">Or paste a JSON array</label>
                    <button
                      type="button"
                      onClick={() => {
                        const demoArray = [
                          DEMO_PRESET_SAMPLES.cleanSpringWater.data,
                          DEMO_PRESET_SAMPLES.urbanRiverWater.data,
                          DEMO_PRESET_SAMPLES.industrialEffluent.data
                        ];
                        setRawJsonText(JSON.stringify(demoArray, null, 2));
                        setBatchParseError('');
                        loadBatchSamples(demoArray);
                      }}
                      className="link text-xs"
                    >
                      Insert 3 example samples
                    </button>
                  </div>
                  <textarea
                    id="raw-json"
                    rows={6}
                    value={rawJsonText}
                    onChange={(event) => handleJsonPaste(event.target.value)}
                    placeholder='[ { "location": "Site A", "ph": 7.4, "turbidity": 2.5, ... } ]'
                    className="input h-auto font-mono"
                  ></textarea>
                  {batchParseError && <Message>{batchParseError}</Message>}
                </div>

                {/* Every uploaded sample with its percentage */}
                {parsedBatchSamples.length > 0 && (
                  <BatchTable
                    samples={parsedBatchSamples}
                    results={batchResults}
                    selectedRecord={predictionResult}
                    onSelectRecord={handleSelectBatchRecord}
                  />
                )}

                <button
                  type="button"
                  onClick={handleBatchSubmit}
                  disabled={isAnalyzing || parsedBatchSamples.length === 0}
                  className={`w-full ${batchResults ? 'btn-secondary' : 'btn-primary'}`}
                >
                  {isAnalyzing ? 'Analyzing...' : 'Analyze Batch'}
                </button>

                <SaveSamplesButton
                  label={`Save ${batchResults ? batchResults.records.length : ''} Samples to Database`.replace('  ', ' ')}
                  isSaved={Boolean(batchResults?.isSaved)}
                  isSaving={isSaving}
                  disabled={!batchResults}
                  hint={batchResults ? 'Analyzed but not saved yet.' : 'Analyze the batch first, then save it.'}
                  onSave={handleSaveBatch}
                />
                {batchResults?.alreadySaved > 0 && (
                  <Message tone="warning">
                    {batchResults.alreadySaved} of {batchResults.records.length} samples were already in the database, so they were not added again.
                  </Message>
                )}
                {batchResults?.isSaved && batchResults.records.some(({ riskStatus }) => riskStatus !== 'Safe') && (
                  <Link to="/stations" className="w-full btn-secondary">See the stations that need action</Link>
                )}

                {batchResults && (
                  <ExportButtons
                    getRecords={() => batchResults.records}
                    description="Batch analysis"
                    rejected={batchResults.rejected}
                    hasWrittenSummary
                  />
                )}
              </div>
            </Card>
          )}

          {treatmentSimulatorValues && (
            <Card
              title="What-If Simulator"
              description="Move the values to where a treatment would bring them and see the new result. Nothing is saved."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                {SIMULATOR_SLIDERS.map(({ key, label, unit, ...range }) => (
                  <label key={key} className="block">
                    <span className="flex justify-between text-sm">
                      <span className="font-semibold text-slate-700">{label}</span>
                      <span className="font-bold text-slate-900">{treatmentSimulatorValues[key]} {unit}</span>
                    </span>
                    <input
                      type="range"
                      {...range}
                      value={treatmentSimulatorValues[key]}
                      onChange={(event) => setTreatmentSimulatorValues((current) => ({ ...current, [key]: Number(event.target.value) }))}
                      className="mt-1 w-full accent-sky-700"
                    />
                    <span className="flex justify-between text-xs text-slate-500">
                      <span>{range.min}</span>
                      <span>{range.max}</span>
                    </span>
                  </label>
                ))}
              </div>
              <button type="button" onClick={handleRunTreatmentSimulation} disabled={isSimulating} className="mt-4 w-full btn-primary">
                {isSimulating ? 'Calculating...' : 'Try these values'}
              </button>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {currentActiveDisplay ? (
            <>
              <ResultSummary record={currentActiveDisplay} />
              <TreatmentAdvice record={currentActiveDisplay} />
            </>
          ) : (
            <EmptyCard>
              <FlaskConical className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h2 className="card-title">No result yet</h2>
              <p className="mt-1">
                {selectedTab === 'manual'
                  ? 'Enter the 8 values, or load a preset, then press Analyze sample. The result and the treatment appear here.'
                  : 'Choose a file, then press Analyze Batch. The result and the treatment of the selected sample appear here.'}
              </p>
            </EmptyCard>
          )}
        </div>
      </div>
    </div>
  );
};
