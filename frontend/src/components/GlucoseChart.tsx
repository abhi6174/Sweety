import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Reading, ReadingSlot, SLOT_LABELS } from '../types';
import { formatDateRange, formatDisplayDate } from '../utils/date';

interface GlucoseChartProps {
  readings: Reading[];
  startDate: string;
  endDate: string;
}

interface ChartPoint {
  xLabel: string;
  readingDate: string;
  slotLabel: string;
  value: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ChartPoint }>;
}

const SLOT_ORDER: Record<ReadingSlot, number> = {
  morning_fasting: 1,
  after_breakfast: 2,
  after_lunch: 3,
  after_dinner: 4,
};

function shortDateLabel(dateStr: string): string {
  const formatted = formatDisplayDate(dateStr);
  const parts = formatted.split(' ');
  return parts.length >= 2 ? `${parts[0]} ${parts[1]}` : dateStr;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-md">
      <p className="text-xs font-semibold text-slate-800">
        {formatDisplayDate(point.readingDate)}
      </p>
      <p className="mt-0.5 text-xs text-slate-500">{point.slotLabel}</p>
      <p className="mt-1 text-sm font-bold text-emerald-700">
        {point.value} mg/dl
      </p>
    </div>
  );
}

export function GlucoseChart({
  readings,
  startDate,
  endDate,
}: GlucoseChartProps) {
  const sorted = [...readings].sort((a, b) => {
    if (a.reading_date !== b.reading_date) {
      return a.reading_date.localeCompare(b.reading_date);
    }
    return SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot];
  });

  const data: ChartPoint[] = sorted.map((reading) => ({
    xLabel: shortDateLabel(reading.reading_date),
    readingDate: reading.reading_date,
    slotLabel: SLOT_LABELS[reading.slot],
    value: reading.value,
  }));

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Trend Overview
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-slate-900">
            Month-to-Date Glucose Trend
          </h2>
        </div>
        <p className="text-sm text-slate-500">
          {formatDateRange(startDate, endDate)}
        </p>
      </div>

      {data.length === 0 ? (
        <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
          <p className="text-sm font-medium text-slate-500">
            No readings recorded for this period.
          </p>
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="xLabel"
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickMargin={8}
              />
              <YAxis
                domain={[40, 'auto']}
                tick={{ fontSize: 12, fill: '#64748b' }}
                unit=" mg/dl"
                width={72}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#059669"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#059669', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
