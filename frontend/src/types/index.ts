export type ReadingSlot =
  | 'morning_fasting'
  | 'after_breakfast'
  | 'after_lunch'
  | 'after_dinner';

export const SLOT_OPTIONS: ReadonlyArray<{ value: ReadingSlot; label: string }> = [
  { value: 'morning_fasting', label: 'Morning (fasting)' },
  { value: 'after_breakfast', label: 'After breakfast' },
  { value: 'after_lunch', label: 'After lunch' },
  { value: 'after_dinner', label: 'After dinner' },
];

export const SLOT_LABELS: Record<ReadingSlot, string> = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Reading {
  id: string;
  user_id: string;
  reading_date: string;
  slot: ReadingSlot;
  value: number;
  created_at: string;
  updated_at: string;
}

export interface PeriodStats {
  count: number;
  highest: number | null;
  lowest: number | null;
  average: number | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedReadingsResponse {
  readings: Reading[];
  pagination: PaginationMeta;
}

export interface ReportsResponse {
  selectedDate: string;
  daily: {
    startDate: string;
    endDate: string;
    stats: PeriodStats;
    readings: Reading[];
  };
  monthToDate: {
    startDate: string;
    endDate: string;
    stats: PeriodStats;
  };
  monthly: {
    startDate: string;
    endDate: string;
    stats: PeriodStats;
  };
}

export interface ApiErrorPayload {
  error: string;
  field?: string;
}
