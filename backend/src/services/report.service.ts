import { readingRepository } from '../repositories/reading.repository';
import { ReportsResponse } from '../types';
import { AppError } from '../utils/AppError';
import {
  getReportDateRanges,
  getTodayDateString,
  isValidDateString,
} from '../utils/date.utils';

export const reportService = {
  async getReports(userId: string, rawDate?: unknown): Promise<ReportsResponse> {
    let selectedDate: string;

    if (rawDate === undefined || rawDate === '') {
      selectedDate = getTodayDateString();
    } else if (isValidDateString(rawDate)) {
      selectedDate = rawDate;
    } else {
      throw new AppError('Please enter a valid date.', 400, 'reading_date');
    }

    const ranges = getReportDateRanges(selectedDate);

    const [dailyStats, dailyReadings, mtdStats, monthlyStats] = await Promise.all([
      readingRepository.getStatsByDateRange(
        userId,
        ranges.daily.startDate,
        ranges.daily.endDate
      ),
      readingRepository.findByUser(userId, { date: selectedDate }),
      readingRepository.getStatsByDateRange(
        userId,
        ranges.monthToDate.startDate,
        ranges.monthToDate.endDate
      ),
      readingRepository.getStatsByDateRange(
        userId,
        ranges.monthly.startDate,
        ranges.monthly.endDate
      ),
    ]);

    return {
      selectedDate,
      daily: {
        startDate: ranges.daily.startDate,
        endDate: ranges.daily.endDate,
        stats: dailyStats,
        readings: dailyReadings,
      },
      monthToDate: {
        startDate: ranges.monthToDate.startDate,
        endDate: ranges.monthToDate.endDate,
        stats: mtdStats,
      },
      monthly: {
        startDate: ranges.monthly.startDate,
        endDate: ranges.monthly.endDate,
        stats: monthlyStats,
      },
    };
  },
};
