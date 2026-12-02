import React from 'react';
import { PeriodStats } from '../types';
import { formatDateRange } from '../utils/date';

interface ReportCardProps {
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  stats: PeriodStats;
  children?: React.ReactNode;
}

export function ReportCard({
  title,
  subtitle,
  startDate,
  endDate,
  stats,
  children,
}: ReportCardProps) {
  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
          {subtitle}
        </p>
        <h2 className="mt-0.5 text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          {formatDateRange(startDate, endDate)}
        </p>
      </div>

      {stats.count === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm font-medium text-slate-500">
            No readings recorded for this period.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Highest</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {stats.highest} <span className="text-xs font-normal text-slate-500">mg/dl</span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Lowest</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {stats.lowest} <span className="text-xs font-normal text-slate-500">mg/dl</span>
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3">
            <p className="text-xs font-medium text-emerald-800">Average</p>
            <p className="mt-1 text-xl font-bold text-emerald-900">
              {stats.average !== null ? stats.average.toFixed(1) : '—'}{' '}
              <span className="text-xs font-normal text-emerald-700">mg/dl</span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Total Readings</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {stats.count}
            </p>
          </div>
        </div>
      )}

      {children && <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>}
    </section>
  );
}
