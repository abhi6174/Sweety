export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface ReportDateRanges {
  daily: DateRange;
  monthToDate: DateRange;
  monthly: DateRange;
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function formatUtcDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function parseDateParts(
  dateStr: string
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() + 1 !== month ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function isValidDateString(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== 'string') return false;
  return parseDateParts(dateStr) !== null;
}

/**
 * Returns the server's local calendar date formatted as YYYY-MM-DD.
 */
export function getTodayDateString(now: Date = new Date()): string {
  return formatUtcDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function isFutureDate(
  dateStr: string,
  todayStr: string = getTodayDateString()
): boolean {
  return dateStr > todayStr;
}

/**
 * Computes Daily, Month-to-Date, and Previous Calendar Month date ranges
 * using pure UTC calendar math so DST and timezone offsets cannot drift dates.
 */
export function getReportDateRanges(dateStr: string): ReportDateRanges {
  const parts = parseDateParts(dateStr);
  if (!parts) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }

  const { year, month } = parts;

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  return {
    daily: {
      startDate: dateStr,
      endDate: dateStr,
    },
    monthToDate: {
      startDate: formatUtcDate(year, month, 1),
      endDate: dateStr,
    },
    monthly: {
      startDate: formatUtcDate(prevYear, prevMonth, 1),
      endDate: formatUtcDate(prevYear, prevMonth, prevLastDay),
    },
  };
}
