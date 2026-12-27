import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import apiClient from '../services/api';
import { formatDateTime } from '../utils/exportRecords';
import { Card } from '../components/ui/Card';
import { Loading, Message, PageHeader } from '../components/ui/Page';
import { Tabs } from '../components/ui/Tabs';
import { StatusBadge } from '../components/dashboard/StatusBadge';
import { BeforeAfter } from '../components/BeforeAfter';
import { DoseList } from '../components/DoseList';
import { StationCondition } from '../components/StationCondition';
import { StationHistory } from '../components/StationHistory';
import { SolvedProblems } from '../components/SolvedProblems';
import { StationSampleForm } from '../components/StationSampleForm';

const VIEWS = [{ key: 'now', label: 'Now' }, { key: 'history', label: 'History' }];
const SHORT_PLAN_STEPS = 3;

// The steps and amounts for the newest unsafe sample
const TreatmentPlan = ({ plan }) => (
  <div className="space-y-5">
    <ol className="space-y-3">
      {plan.steps.map((step, index) => (
        <li key={step} className="flex gap-3 text-sm leading-relaxed text-slate-700">
          <span className="shrink-0 w-6 h-6 rounded-full bg-sky-100 text-sky-800 text-xs font-bold flex items-center justify-center">{index + 1}</span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
    <DoseList doses={plan.doses} />
  </div>
);

function describeSaved(hadProblem, status) {
  if (status !== 'Safe') return 'Sample saved. The water is still not safe: the treatment below covers what is wrong now.';
  return hadProblem ? 'Sample saved. It is safe, so the problem is solved.' : 'Sample saved. The station is safe.';
}

// Everything about one station: its condition, the treatment, the next sample, and its history
export const Station = () => {
  const [searchParameters] = useSearchParams();
  const name = searchParameters.get('name') || '';
  const [station, setStation] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [savedMessage, setSavedMessage] = useState(null); // { text, isSafe }
  const [isAdding, setIsAdding] = useState(false); // The form is open at once only when there is a problem
  const [view, setView] = useState('now');
  const topRef = useRef(null);

  const fetchStation = useCallback(
    () => apiClient.get('/analytics/station', { params: { name } }).then((response) => response.data.data),
    [name]
  );

  useEffect(() => {
    let isCurrent = true;
    setStation(null);
    setLoadError('');
    setSavedMessage(null);
    setIsAdding(false);
    setView('now');
    fetchStation()
      .then((data) => isCurrent && setStation(data))
      .catch((error) => isCurrent && setLoadError(error.response?.data?.error || 'The station could not be loaded.'));
    return () => {
      isCurrent = false;
    };
  }, [fetchStation]);

  const handleSampleSaved = async (record) => {
    const hadProblem = Boolean(station.openProblem);
    try {
      setStation(await fetchStation());
    } catch {
      setLoadError('The sample was saved, but the page could not be updated. Reload it.');
      return;
    }
    setIsAdding(false);
    setSavedMessage({ text: describeSaved(hadProblem, record.riskStatus), isSafe: record.riskStatus === 'Safe' });
    topRef.current?.scrollIntoView({ block: 'start' });
  };

  const openProblem = station?.openProblem;
  // The change goes under the shorter column, so neither side is left empty
  const isPlanShort = openProblem?.plan.steps.length <= SHORT_PLAN_STEPS;
  const changeSoFar = openProblem?.comparison && (
    <Card title="Change so far" description="The worst earlier value of this problem and the newest one">
      <BeforeAfter comparison={openProblem.comparison} />
    </Card>
  );

  return (
    <div ref={topRef} className="page scroll-mt-4">
      <PageHeader
        back={<Link to="/stations" className="link"><ArrowLeft className="w-4 h-4" />Stations</Link>}
        title={name || 'Station'}
        badge={station && <StatusBadge status={station.latest.riskStatus} />}
        text={station && `Latest sample: ${formatDateTime(station.latest.timestamp)}`}
        actions={station && (
          <>
            <Link to={`/sample/${station.samples[station.samples.length - 1]._id}`} className="btn-secondary">Full result</Link>
            <Link to={`/history?location=${encodeURIComponent(name)}`} className="btn-secondary">All samples and export</Link>
          </>
        )}
      />

      {loadError && <Message>{loadError}</Message>}
      {!station && !loadError && <Loading>Loading station...</Loading>}
      {savedMessage && <Message tone={savedMessage.isSafe ? 'success' : 'warning'}>{savedMessage.text}</Message>}
      {station && <Tabs label="View" tabs={VIEWS} activeKey={view} onSelect={setView} />}

      {station && view === 'history' && <StationHistory station={station} />}

      {station && view === 'now' && (
        <div className="space-y-6">
          <StationCondition latest={station.latest} problemSamples={openProblem?.samples} />

          <div className={`grid grid-cols-1 gap-6 items-start ${openProblem ? 'lg:grid-cols-2' : ''}`}>
            {openProblem && (
              <div className="space-y-6">
                <Card title="1. Treat the water" description="The steps and the estimated amount of each material">
                  <TreatmentPlan plan={openProblem.plan} />
                </Card>
                {isPlanShort && changeSoFar}
              </div>
            )}
            <div className="space-y-6">
              <Card
                title={openProblem ? '2. Enter a new sample after the treatment' : 'Add a new sample'}
                description={openProblem ? 'When it is safe, the problem is solved automatically' : 'If it is not safe, the treatment appears on this page'}
              >
                {openProblem || isAdding ? (
                  <StationSampleForm key={name} station={name} onSaved={handleSampleSaved} />
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAdding(true)}
                    className="btn-primary"
                  >
                    Enter values
                  </button>
                )}
              </Card>
              {!isPlanShort && changeSoFar}
            </div>
          </div>

          {station.solvedProblems.length > 0 && <SolvedProblems problems={station.solvedProblems} />}
        </div>
      )}
    </div>
  );
};
