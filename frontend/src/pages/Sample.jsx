import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import apiClient from '../services/api';
import { Loading, Message, PageHeader } from '../components/ui/Page';
import { Card } from '../components/ui/Card';
import { ResultSummary } from '../components/ResultSummary';
import { TreatmentAdvice } from '../components/TreatmentAdvice';
import { StatusBadge } from '../components/dashboard/StatusBadge';
import { StationLink } from '../components/dashboard/StationLink';
import { formatDateTime } from '../utils/exportRecords';

const MODEL_CLASSES = ['Clean', 'Moderate', 'Polluted'];

const describeDetails = (record) => [
  ['Model prediction', MODEL_CLASSES[record.predictedClass]],
  ['Model score', `${record.drinkabilityScore.toFixed(2)}%`],
  ['Unusual combination', record.isAnomaly ? 'Yes' : 'No'],
  ['Temperature', `${record.temperature} °C`],
  ['Alkalinity', record.alkalinity == null ? 'Not measured' : `${record.alkalinity} mg/L`],
  ['Entered by', record.submittedBy?.name || 'Unknown'],
  ['Saved', formatDateTime(record.createdAt)]
];

// The full saved result of one sample, shown like the analysis page
export const Sample = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isFirstPage = useLocation().key === 'default'; // Opened directly, so there is nothing to go back to
  const [record, setRecord] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setRecord(null);
    setLoadError('');
    apiClient
      .get(`/history/${id}`)
      .then((response) => isCurrent && setRecord(response.data.data))
      .catch((error) => isCurrent && setLoadError(error.response?.data?.error || 'The sample could not be loaded.'));
    return () => {
      isCurrent = false;
    };
  }, [id]);

  return (
    <div className="page">
      <PageHeader
        back={
          <button type="button" onClick={() => (isFirstPage ? navigate('/history') : navigate(-1))} className="link">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        }
        title={record?.location || 'Sample'}
        badge={record && <StatusBadge status={record.riskStatus} />}
        text={record && `Sample of ${formatDateTime(record.timestamp)}`}
        actions={record && <StationLink name={record.location} className="btn-secondary">Open this station</StationLink>}
      />

      {loadError && <Message>{loadError}</Message>}
      {!record && !loadError && <Loading>Loading sample...</Loading>}

      {record && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-6">
            <ResultSummary record={record} />
            <Card title="Sample details">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                {describeDetails(record).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="text-sm font-semibold text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
          <TreatmentAdvice record={record} />
        </div>
      )}
    </div>
  );
};
