import React from 'react';
import { Link } from 'react-router-dom';
import { Card, StatCard } from './ui/Card';
import { ExceededLimits } from './dashboard/ExceededLimits';
import { ParameterChart } from './dashboard/ParameterChart';
import { StatusBadge } from './dashboard/StatusBadge';
import { describeReason } from '../utils/describeSample';
import { formatDateTime } from '../utils/exportRecords';

const RECENT_COUNT = 10;

const MEASUREMENTS = [
  ['ph', 'pH', ''],
  ['turbidity', 'Turbidity', 'NTU'],
  ['do', 'Dissolved oxygen', 'mg/L'],
  ['bod', 'BOD', 'mg/L'],
  ['lead', 'Lead', 'mg/L'],
  ['mercury', 'Mercury', 'mg/L'],
  ['arsenic', 'Arsenic', 'mg/L'],
  ['temperature', 'Temperature', '°C']
];

const describeSample = (sample) =>
  sample.riskStatus === 'Safe' ? 'All values within limits' : describeReason(sample);

// Earlier samples of one station: totals, how each value moved, and the newest results
export const StationHistory = ({ station }) => {
  const recentSamples = station.samples.slice(-RECENT_COUNT).reverse();
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Samples" value={station.total} />
        <StatCard label="Within limits" value={`${station.complianceRate}%`} />
        <StatCard label="Critical samples" value={station.critical} />
        <StatCard label="Average score" value={`${station.averageScore}%`} />
      </div>

      <Card
        title="Measurements over time"
        description={`Dashed lines are the limits. ${
          station.total > station.samples.length
            ? `Showing the newest ${station.samples.length} of ${station.total} samples.`
            : `Samples shown: ${station.total}.`
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {MEASUREMENTS.map(([key, label, unit]) => (
            <ParameterChart key={key} dataKey={key} label={label} unit={unit} samples={station.samples} limit={station.limits[key]} />
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Recent samples" description={`Newest ${recentSamples.length}. Select a date to see the full result.`} className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                  <th className="text-right">Model score</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {recentSamples.map((sample) => (
                  <tr key={sample._id}>
                    <td className="whitespace-nowrap">
                      <Link to={`/sample/${sample._id}`} className="link">{formatDateTime(sample.timestamp)}</Link>
                    </td>
                    <td><StatusBadge status={sample.riskStatus} /></td>
                    <td className="text-right font-bold">{sample.drinkabilityScore.toFixed(2)}%</td>
                    <td>{describeSample(sample)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <ExceededLimits parameters={station.parameters} />
      </div>
    </div>
  );
};
