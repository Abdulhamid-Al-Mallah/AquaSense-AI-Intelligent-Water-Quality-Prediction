import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../services/api';
import { EmptyCard, Loading, Message, PageHeader, RefreshButton } from '../components/ui/Page';
import { DateFilter, FilterBar, SelectFilter } from '../components/ui/Filters';
import { StationInput } from '../components/ui/StationInput';
import { StatTiles } from '../components/dashboard/StatTiles';
import { NearLimits } from '../components/dashboard/NearLimits';
import { OverdueStations } from '../components/dashboard/OverdueStations';
import { LimitHeatmap } from '../components/dashboard/LimitHeatmap';
import { RiskTrendChart } from '../components/dashboard/RiskTrendChart';
import { ExceededLimits } from '../components/dashboard/ExceededLimits';
import { WrittenSummary } from '../components/dashboard/WrittenSummary';
import { StationTable } from '../components/dashboard/StationTable';

const PERIODS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom dates' }
];

// Whole days in the user's own time zone
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const endOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

function buildQuery({ period, customStart, customEnd, station }) {
  const query = { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  if (station) query.location = station;
  if (period === 'custom') {
    if (customStart) query.startDate = startOfDay(new Date(`${customStart}T00:00:00`)).toISOString();
    if (customEnd) query.endDate = endOfDay(new Date(`${customEnd}T00:00:00`)).toISOString();
  } else if (period !== 'all') {
    const firstDay = new Date();
    firstDay.setDate(firstDay.getDate() - (Number(period) - 1));
    query.startDate = startOfDay(firstDay).toISOString();
    query.endDate = endOfDay(new Date()).toISOString();
  }
  return query;
}

export const Dashboard = () => {
  const [filters, setFilters] = useState({ period: '30', customStart: '', customEnd: '', station: '' });
  const [refreshCount, setRefreshCount] = useState(0);
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isCurrent = true; // A slow answer to older filters must not replace a newer one
    setIsLoading(true);
    setLoadError('');
    apiClient
      .get('/analytics/dashboard', { params: buildQuery(filters) })
      .then((response) => isCurrent && setDashboard(response.data.data))
      .catch((error) => isCurrent && setLoadError(error.response?.data?.error || 'The dashboard could not be loaded.'))
      .finally(() => isCurrent && setIsLoading(false));
    return () => {
      isCurrent = false;
    };
  }, [filters, refreshCount]);

  const updateFilter = (name, value) => setFilters((current) => ({ ...current, [name]: value }));
  const showAllTime = () => setFilters((current) => ({ ...current, period: 'all' }));

  return (
    <div className="page">
      <PageHeader
        title="Overview & Analytics"
        text="Where to act first, why, and whether quality is improving"
        actions={<RefreshButton onClick={() => setRefreshCount(refreshCount + 1)} isLoading={isLoading} />}
      />

      <FilterBar>
        <StationInput
          className="flex-1 min-w-[14rem]"
          value={filters.station}
          onChange={(name) => updateFilter('station', name)}
          placeholder="All stations"
          mustChoose
        />
        <SelectFilter label="Period" value={filters.period} onChange={(value) => updateFilter('period', value)} options={PERIODS} />
        {filters.period === 'custom' && (
          <>
            <DateFilter label="From" value={filters.customStart} max={filters.customEnd} onChange={(value) => updateFilter('customStart', value)} />
            <DateFilter label="To" value={filters.customEnd} min={filters.customStart} onChange={(value) => updateFilter('customEnd', value)} />
          </>
        )}
      </FilterBar>

      {loadError && <Message>{loadError}</Message>}
      {!dashboard && isLoading && <Loading>Loading dashboard...</Loading>}

      {dashboard && !loadError && (
        dashboard.summary.total === 0 ? (
          <>
            <EmptyCard>
              {dashboard.lastSamples.length === 0 ? (
                <p>
                  No samples saved yet.{' '}
                  <Link to="/analyze" className="link">Analyze your first samples</Link>
                </p>
              ) : (
                <p>
                  No samples match these filters.{' '}
                  {filters.period !== 'all' && (
                    <button type="button" onClick={showAllTime} className="link">
                      Show all time
                    </button>
                  )}
                </p>
              )}
            </EmptyCard>
            {dashboard.lastSamples.length > 0 && <OverdueStations lastSamples={dashboard.lastSamples} />}
          </>
        ) : (
          <>
            <StatTiles summary={dashboard.summary} previous={dashboard.previous} />
            <WrittenSummary sentences={dashboard.writtenSummary} />
            <StationTable stations={dashboard.stations} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <NearLimits stations={dashboard.stations} />
              <OverdueStations lastSamples={dashboard.lastSamples} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <RiskTrendChart trend={dashboard.trend} />
              <ExceededLimits parameters={dashboard.parameters} />
            </div>
            <LimitHeatmap stations={dashboard.stations} />
          </>
        )
      )}
    </div>
  );
};
