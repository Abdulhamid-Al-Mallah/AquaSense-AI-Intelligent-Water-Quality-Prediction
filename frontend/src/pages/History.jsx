import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Printer, Trash2 } from 'lucide-react';
import apiClient from '../services/api';
import { Pagination } from '../components/Pagination';
import { ExportButtons } from '../components/ExportButtons';
import { SampleReport } from '../components/SampleReport';
import { StatusBadge } from '../components/dashboard/StatusBadge';
import { DateFilter, FilterBar, SelectFilter } from '../components/ui/Filters';
import { EmptyCard, Loading, PageHeader } from '../components/ui/Page';
import { StationInput } from '../components/ui/StationInput';
import { formatDateTime } from '../utils/exportRecords';

const PAGE_SIZE = 10;
const EXPORT_PAGE_SIZE = 500;

const RISK_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'Safe', label: 'Safe' },
  { value: 'Moderate', label: 'Moderate' },
  { value: 'Critical', label: 'Critical' }
];

export const History = () => {
  const [auditRecords, setAuditRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const [selectedRecordForCertificate, setSelectedRecordForCertificate] = useState(null);

  // Search and Filter Criteria State
  // Kept in the address, so going back from a sample returns to the same list
  const [searchParameters, setSearchParameters] = useSearchParams();
  const [searchLocationQuery, setSearchLocationQuery] = useState(searchParameters.get('location') || '');
  const [filterRiskCategory, setFilterRiskCategory] = useState(searchParameters.get('risk') || '');
  const [startDate, setStartDate] = useState(searchParameters.get('from') || '');
  const [endDate, setEndDate] = useState(searchParameters.get('to') || '');
  const [page, setPage] = useState(Math.max(1, Math.trunc(Number(searchParameters.get('page'))) || 1));
  const [totalRecords, setTotalRecords] = useState(0);

  // Requests one page of the records that match the current filters
  const requestRecords = (pageNumber, limit) => {
    const queryParameters = new URLSearchParams({ page: pageNumber, limit });
    if (searchLocationQuery) queryParameters.append('location', searchLocationQuery);
    if (filterRiskCategory) queryParameters.append('riskStatus', filterRiskCategory);
    // Dates are whole days in the user's own time zone
    if (startDate) queryParameters.append('startDate', new Date(`${startDate}T00:00:00`).toISOString());
    if (endDate) queryParameters.append('endDate', new Date(`${endDate}T23:59:59.999`).toISOString());
    return apiClient.get(`/history?${queryParameters.toString()}`);
  };

  // Loads every filtered record, not only the visible page
  const fetchRecordsForExport = async () => {
    const records = [];
    let totalPages = 1;
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
      const { data } = await requestRecords(pageNumber, EXPORT_PAGE_SIZE);
      records.push(...data.data);
      totalPages = data.pages;
    }
    return records;
  };

  const exportDescription = [
    searchLocationQuery ? `Station contains "${searchLocationQuery}"` : 'All stations',
    filterRiskCategory ? `${filterRiskCategory} only` : 'All risk levels',
    startDate && `From ${startDate}`,
    endDate && `Until ${endDate}`
  ].filter(Boolean).join(' · ');

  const latestRequest = useRef(0); // A slow answer to older filters must not replace a newer one
  const fetchAuditRecords = async () => {
    const requestNumber = ++latestRequest.current;
    try {
      setIsLoading(true);
      const response = await requestRecords(page, PAGE_SIZE);
      if (response.data?.success && requestNumber === latestRequest.current) {
        setAuditRecords(response.data.data);
        setTotalRecords(response.data.total);
      }
    } catch (fetchError) {
      console.error('Error fetching audit history:', fetchError.message);
    } finally {
      if (requestNumber === latestRequest.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    const filters = { location: searchLocationQuery, risk: filterRiskCategory, from: startDate, to: endDate, page: page > 1 ? page : '' };
    setSearchParameters(Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), { replace: true });
    fetchAuditRecords();
  }, [searchLocationQuery, filterRiskCategory, startDate, endDate, page]);

  const handleDeleteRecord = async (recordId) => {
    const isConfirmed = window.confirm('Are you sure you want to permanently delete this water-quality record?');
    if (!isConfirmed) return;

    try {
      await apiClient.delete(`/history/${recordId}`);
      // Step back when the last record of the last page was deleted
      if (auditRecords.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        fetchAuditRecords();
      }
    } catch (deleteError) {
      const errorMessage = deleteError.response?.data?.error || 'Failed to delete record.';
      alert(errorMessage);
    }
  };

  // A new filter always starts from the first page
  const applyFilter = (setFilter) => (value) => {
    setFilter(value);
    setPage(1);
  };

  return (
    <div className="page">
      <PageHeader
        title="Audit Logs & Reports"
        text="Select a sample to see its full result"
        actions={
          <ExportButtons
            getRecords={fetchRecordsForExport}
            description={exportDescription}
            // With one risk level only, a station's latest sample can be missing and the text would mislead
            hasWrittenSummary={!filterRiskCategory}
            disabled={isLoading || totalRecords === 0}
          />
        }
      />

      <FilterBar>
        <StationInput
          className="flex-1 min-w-[14rem]"
          value={searchLocationQuery}
          onChange={applyFilter(setSearchLocationQuery)}
          placeholder="All stations"
        />
        <SelectFilter label="Status" value={filterRiskCategory} onChange={applyFilter(setFilterRiskCategory)} options={RISK_OPTIONS} />
        <DateFilter label="From" value={startDate} max={endDate} onChange={applyFilter(setStartDate)} />
        <DateFilter label="To" value={endDate} min={startDate} onChange={applyFilter(setEndDate)} />
      </FilterBar>

      {isLoading ? (
        <Loading>Loading samples...</Loading>
      ) : auditRecords.length === 0 ? (
        <EmptyCard>No sample matches these filters.</EmptyCard>
      ) : (
        <div className="card overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Station</th>
                <th>Date</th>
                <th>Status</th>
                <th className="text-right">Model score</th>
                <th className="text-right">pH</th>
                <th className="text-right">Turbidity (NTU)</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {auditRecords.map((record) => (
                <tr key={record._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/sample/${record._id}`)}>
                  <td className="font-bold text-slate-900">
                    <Link to={`/sample/${record._id}`} onClick={(event) => event.stopPropagation()} className="hover:underline">{record.location}</Link>
                  </td>
                  <td className="whitespace-nowrap">{formatDateTime(record.timestamp)}</td>
                  <td><StatusBadge status={record.riskStatus} /></td>
                  <td className="text-right font-bold">{record.drinkabilityScore.toFixed(2)}%</td>
                  <td className="text-right">{record.ph?.toFixed(2)}</td>
                  <td className="text-right">{record.turbidity?.toFixed(2)}</td>
                  <td className="text-right whitespace-nowrap" onClick={(event) => event.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setSelectedRecordForCertificate(record)}
                      title="Export analysis summary"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(record._id)}
                      title="Delete Record"
                      className="ml-1 p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalRecords > 0 && (
        <Pagination page={page} pageSize={PAGE_SIZE} totalItems={totalRecords} onPageChange={setPage} />
      )}

      {selectedRecordForCertificate && (
        <SampleReport record={selectedRecordForCertificate} onClose={() => setSelectedRecordForCertificate(null)} />
      )}
    </div>
  );
};
