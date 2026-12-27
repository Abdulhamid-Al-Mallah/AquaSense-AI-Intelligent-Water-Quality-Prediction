import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { describeReason, formatMeasurement, sortBySeverity } from '../../utils/describeSample';
import { Card } from '../ui/Card';
import { StationLink, stationPath } from './StationLink';
import { StatusBadge } from './StatusBadge';

const COLUMNS = [
  { key: 'location', label: 'Station' },
  { key: 'latest', label: 'Latest status' }, // Keeps the server's urgency order
  { key: 'problem', label: 'Problem now', isText: true },
  { key: 'total', label: 'Samples', isNumber: true },
  { key: 'complianceRate', label: 'Within limits', isNumber: true },
  { key: 'averageScore', label: 'Average score', isNumber: true }
];

const VISIBLE_PROBLEMS = 2;

// What is wrong in the latest sample, the most serious values first
const ProblemNow = ({ latest }) => {
  if (latest.riskStatus === 'Safe') return <span className="text-slate-500">None</span>;
  if (latest.exceeded.length === 0) return describeReason(latest);
  const hiddenCount = latest.exceeded.length - VISIBLE_PROBLEMS;
  return (
    <>
      {sortBySeverity(latest.exceeded).slice(0, VISIBLE_PROBLEMS).map(formatMeasurement).join(', ')}
      {hiddenCount > 0 && <span className="text-slate-500"> +{hiddenCount} more</span>}
    </>
  );
};

// Every station in one list: which one needs work first, why, and how it did in the period
export const StationTable = ({ stations }) => {
  const navigate = useNavigate();
  const [sort, setSort] = useState({ key: 'latest', isAscending: true });

  const sortedStations = [...stations];
  if (sort.key !== 'latest') {
    sortedStations.sort((a, b) =>
      typeof a[sort.key] === 'number' ? a[sort.key] - b[sort.key] : a[sort.key].localeCompare(b[sort.key])
    );
  }
  if (!sort.isAscending) sortedStations.reverse();

  const handleSort = (key) =>
    setSort((current) => ({ key, isAscending: current.key === key ? !current.isAscending : true }));

  return (
    <Card title="Stations" description="Most urgent first. Select a station to see its treatment, or a column title to sort.">
      <div className="overflow-auto max-h-[32rem]">
        <table className="data-table">
          <thead className="sticky top-0">
            <tr>
              {COLUMNS.map(({ key, label, isNumber, isText }) => {
                if (isText) return <th key={key}>{label}</th>;
                const isActive = sort.key === key;
                const SortIcon = sort.isAscending ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={key}
                    aria-sort={isActive ? (sort.isAscending ? 'ascending' : 'descending') : 'none'}
                    className={isNumber ? 'text-right' : ''}
                  >
                    <button type="button" onClick={() => handleSort(key)} className="hover:text-slate-900 inline-flex items-center space-x-1">
                      <span>{label}</span>
                      {isActive && <SortIcon className="w-3 h-3" />}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedStations.map((station) => (
              <tr key={station.location} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(stationPath(station.location))}>
                <td className="font-bold" onClick={(event) => event.stopPropagation()}>
                  <StationLink name={station.location} />
                </td>
                <td><StatusBadge status={station.latest.riskStatus} /></td>
                <td><ProblemNow latest={station.latest} /></td>
                <td className="text-right">{station.total}</td>
                <td className="text-right font-bold">{station.complianceRate}%</td>
                <td className="text-right">{station.averageScore}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
