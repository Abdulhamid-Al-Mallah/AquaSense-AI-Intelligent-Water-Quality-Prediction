import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../services/api';
import { EmptyCard, Loading, Message, PageHeader, RefreshButton } from '../components/ui/Page';
import { FilterBar } from '../components/ui/Filters';
import { StationInput } from '../components/ui/StationInput';
import { Tabs } from '../components/ui/Tabs';
import { StationCard } from '../components/StationCard';
import { daysSince } from '../utils/sampleAge';

const REFRESH_MILLISECONDS = 60 * 1000;
const OVERDUE_DAYS = 7;

const isSafe = ({ latest }) => latest.riskStatus === 'Safe';

// A station can be in more than one group, e.g. unsafe and overdue
const GROUPS = [
  { key: 'all', label: 'All', includes: () => true },
  { key: 'action', label: 'Needs action', includes: (station) => !isSafe(station) },
  { key: 'near', label: 'Close to a limit', includes: (station) => isSafe(station) && station.latest.nearLimits.length > 0 },
  { key: 'overdue', label: `No sample for ${OVERDUE_DAYS}+ days`, includes: ({ isOverdue }) => isOverdue },
  { key: 'safe', label: 'Safe', includes: isSafe }
];

const SECTIONS = [
  { title: 'Needs action', includes: (station) => !isSafe(station) },
  { title: 'Safe', includes: isSafe }
];

// Watches every station in one place: its condition now, what is wrong, and what is due
export const Stations = () => {
  const [stations, setStations] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [groupKey, setGroupKey] = useState('all');
  const [searchText, setSearchText] = useState('');

  const loadStations = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await apiClient.get('/analytics/dashboard');
      setStations(
        response.data.data.stations.map((station) => {
          const days = daysSince(station.latest.timestamp);
          return { ...station, days, isOverdue: days >= OVERDUE_DAYS };
        })
      );
      setUpdatedAt(new Date());
      setLoadError('');
    } catch (error) {
      setLoadError(error.response?.data?.error || 'The stations could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Keeps the page current while it is open and visible
  useEffect(() => {
    loadStations();
    const timer = setInterval(() => !document.hidden && loadStations(), REFRESH_MILLISECONDS);
    return () => clearInterval(timer);
  }, [loadStations]);

  const activeGroup = GROUPS.find(({ key }) => key === groupKey);
  const searched = (stations || []).filter(({ location }) => location.toLowerCase().includes(searchText.trim().toLowerCase()));
  const visibleStations = searched.filter(activeGroup.includes);

  const showAll = () => {
    setGroupKey('all');
    setSearchText('');
  };

  return (
    <div className="page">
      <PageHeader
        title="Stations"
        text="Open a station to see its values, its treatment, and to add a new sample"
        actions={
          <>
            {updatedAt && <span className="text-xs text-slate-500">Updated {updatedAt.toLocaleTimeString('en-GB')}, every minute</span>}
            <RefreshButton onClick={loadStations} isLoading={isLoading} />
          </>
        }
      />

      {loadError && <Message>{loadError}{stations && ' The figures below are from the last update.'}</Message>}
      {!stations && !loadError && <Loading>Loading stations...</Loading>}

      {stations?.length === 0 && (
        <EmptyCard>
          No stations yet. A station appears here after its first sample is saved.{' '}
          <Link to="/analyze" className="link">Add a sample</Link>
        </EmptyCard>
      )}

      {stations?.length > 0 && (
        <>
          <FilterBar>
            <StationInput className="flex-1" value={searchText} onChange={setSearchText} placeholder="All stations" />
          </FilterBar>
          <Tabs
            label="Show stations"
            tabs={GROUPS.map(({ key, label, includes }) => ({ key, label, count: searched.filter(includes).length }))}
            activeKey={groupKey}
            onSelect={setGroupKey}
          />

          {visibleStations.length === 0 ? (
            <EmptyCard>
              No station matches.{' '}
              <button type="button" onClick={showAll} className="link">Show all stations</button>
            </EmptyCard>
          ) : (
            SECTIONS.map(({ title, includes }) => {
              const sectionStations = visibleStations.filter(includes);
              return sectionStations.length > 0 && (
                <section key={title}>
                  <h2 className="card-title">{title}</h2>
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {sectionStations.map((station) => <StationCard key={station.location} station={station} />)}
                  </div>
                </section>
              );
            })
          )}
        </>
      )}
    </div>
  );
};
