import { useCallback, useEffect, useState } from 'react';
import { apiClient, extractApiError } from '../api/client';
import { GlucoseChart } from '../components/GlucoseChart';
import { Navbar } from '../components/Navbar';
import { ReportCard } from '../components/ReportCard';
import {
  PaginatedReadingsResponse,
  Reading,
  ReportsResponse,
  SLOT_LABELS,
} from '../types';
import { getTodayDateString } from '../utils/date';

export function ReportsPage() {
  const today = getTodayDateString();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [monthReadings, setMonthReadings] = useState<Reading[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const fetchReports = useCallback(async (date: string) => {
    setLoading(true);
    setError('');
    try {
      const mtdStart = `${date.slice(0, 7)}-01`;
      const [reportsRes, firstReadingsRes] = await Promise.all([
        apiClient.get<ReportsResponse>('/reports', { params: { date } }),
        apiClient.get<PaginatedReadingsResponse>('/readings', {
          params: { from: mtdStart, to: date, page: 1, limit: 100 },
        }),
      ]);

      let allMonthReadings = firstReadingsRes.data.readings;
      if (firstReadingsRes.data.pagination.totalPages > 1) {
        const secondRes = await apiClient.get<PaginatedReadingsResponse>(
          '/readings',
          {
            params: { from: mtdStart, to: date, page: 2, limit: 100 },
          }
        );
        allMonthReadings = [...allMonthReadings, ...secondRes.data.readings];
      }

      setReport(reportsRes.data);
      setMonthReadings(allMonthReadings);
    } catch (err) {
      setError(extractApiError(err).error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchReports(selectedDate);
  }, [fetchReports, selectedDate]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Glucose Reports
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Daily, month-to-date, and previous month statistics.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="report-date-picker"
              className="text-sm font-medium text-slate-700"
            >
              Report Date
            </label>
            <input
              id="report-date-picker"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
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

        {loading || !report ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading reports...
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            <ReportCard
              title="Daily Report"
              subtitle="Selected Day"
              startDate={report.daily.startDate}
              endDate={report.daily.endDate}
              stats={report.daily.stats}
            >
              {report.daily.readings.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Readings on this date
                  </h3>
                  <ul className="space-y-1.5">
                    {report.daily.readings.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-sm"
                      >
                        <span className="text-slate-700">
                          {SLOT_LABELS[item.slot]}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {item.value} mg/dl
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </ReportCard>

            <ReportCard
              title="Month-to-Date"
              subtitle="MTD Summary"
              startDate={report.monthToDate.startDate}
              endDate={report.monthToDate.endDate}
              stats={report.monthToDate.stats}
            />

            <ReportCard
              title="Previous Month"
              subtitle="Monthly Summary"
              startDate={report.monthly.startDate}
              endDate={report.monthly.endDate}
              stats={report.monthly.stats}
            />
          </div>
        )}

        {!loading && report && (
          <GlucoseChart
            readings={monthReadings}
            startDate={report.monthToDate.startDate}
            endDate={report.monthToDate.endDate}
          />
        )}
      </main>
    </div>
  );
}
