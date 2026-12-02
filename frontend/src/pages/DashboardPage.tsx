import { useCallback, useEffect, useState } from 'react';
import { apiClient, extractApiError } from '../api/client';
import { Navbar } from '../components/Navbar';
import { ReadingFormModal } from '../components/ReadingFormModal';
import { ReadingsList } from '../components/ReadingsList';
import { PaginatedReadingsResponse, PaginationMeta, Reading } from '../types';
import { getTodayDateString } from '../utils/date';

const DEFAULT_PAGE_LIMIT = 20;

export function DashboardPage() {
  const today = getTodayDateString();

  const [readings, setReadings] = useState<Reading[]>([]);
  const [page, setPage] = useState<number>(1);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: DEFAULT_PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [dateFilter, setDateFilter] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingReading, setEditingReading] = useState<Reading | null>(null);

  const fetchReadings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: DEFAULT_PAGE_LIMIT,
        ...(dateFilter ? { date: dateFilter } : {}),
      };
      const res = await apiClient.get<PaginatedReadingsResponse>('/readings', {
        params,
      });
      setReadings(res.data.readings);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(extractApiError(err).error);
    } finally {
      setLoading(false);
    }
  }, [dateFilter, page]);

  useEffect(() => {
    void fetchReadings();
  }, [fetchReadings]);

  const handleDateFilterChange = (nextDate: string) => {
    setDateFilter(nextDate);
    setPage(1);
  };

  const handleOpenAdd = () => {
    setEditingReading(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (reading: Reading) => {
    setEditingReading(reading);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/readings/${id}`);
      if (readings.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await fetchReadings();
      }
    } catch (err) {
      setError(extractApiError(err).error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Glucose Readings
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Log up to 4 readings per day across your meal slots.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="dashboard-date-filter" className="sr-only">
                Filter by date
              </label>
              <input
                id="dashboard-date-filter"
                type="date"
                max={today}
                value={dateFilter}
                onChange={(e) => handleDateFilterChange(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => handleDateFilterChange('')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  All dates
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              + Add Reading
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading readings...
          </div>
        ) : (
          <>
            <ReadingsList
              readings={readings}
              onEdit={handleOpenEdit}
              onDelete={handleDelete}
            />

            {pagination.totalPages > 1 && (
              <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-sm font-medium text-slate-600">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setPage((prev) => Math.min(pagination.totalPages, prev + 1))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <ReadingFormModal
        isOpen={modalOpen}
        initialReading={editingReading}
        defaultDate={dateFilter || today}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          void fetchReadings();
        }}
      />
    </div>
  );
}
