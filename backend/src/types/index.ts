export type ReadingSlot =
  | 'morning_fasting'
  | 'after_breakfast'
  | 'after_lunch'
  | 'after_dinner';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
}

export interface UserRecord extends PublicUser {
  password_hash: string;
  created_at: Date;
}

export interface Reading {
  id: string;
  user_id: string;
  reading_date: string;
  slot: ReadingSlot;
  value: number;
  created_at: Date;
  updated_at: Date;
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

export interface PaginatedReadingsResult {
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

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}
