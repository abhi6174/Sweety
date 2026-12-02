import { ReadingFilters, readingRepository } from '../repositories/reading.repository';
import { PaginatedReadingsResult, Reading, ReadingSlot } from '../types';
import { AppError } from '../utils/AppError';
import { isFutureDate, isValidDateString } from '../utils/date.utils';
import { getDuplicateSlotMessage, isValidSlot } from '../utils/slots';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RawReadingBody {
  reading_date?: unknown;
  slot?: unknown;
  value?: unknown;
}

interface ValidatedReadingInput {
  readingDate: string;
  slot: ReadingSlot;
  value: number;
}

function assertValidUuid(id: string): void {
  if (!UUID_REGEX.test(id)) {
    throw new AppError('Reading not found.', 404);
  }
}

function validateReadingFields(rawBody: unknown): ValidatedReadingInput {
  const body = (typeof rawBody === 'object' && rawBody !== null
    ? rawBody
    : {}) as RawReadingBody;

  const { value, reading_date, slot } = body;

  // 1. Value required
  if (
    value === undefined ||
    value === null ||
    value === '' ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    throw new AppError('Please enter a glucose value.', 400, 'value');
  }

  // 2. Value integer & range (40..600)
  const numericValue =
    typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isInteger(numericValue) || numericValue < 40 || numericValue > 600) {
    throw new AppError('Value must be between 40 and 600 mg/dl.', 400, 'value');
  }

  // 3. Valid date format (YYYY-MM-DD)
  if (!isValidDateString(reading_date)) {
    throw new AppError('Please enter a valid date.', 400, 'reading_date');
  }

  // 4. Future date check
  if (isFutureDate(reading_date)) {
    throw new AppError('Date cannot be in the future.', 400, 'reading_date');
  }

  // 5. Valid slot enum
  if (!isValidSlot(slot)) {
    throw new AppError('Please select a valid time slot.', 400, 'slot');
  }

  return {
    readingDate: reading_date,
    slot,
    value: numericValue,
  };
}

async function enforceDailyAndSlotConstraints(
  userId: string,
  readingDate: string,
  slot: ReadingSlot,
  excludeId?: string
): Promise<void> {
  // 6. Max 4 readings/day
  const dailyCount = await readingRepository.countByUserAndDate(
    userId,
    readingDate,
    excludeId
  );
  if (dailyCount >= 4) {
    throw new AppError('You can add only 4 readings per day.', 409, 'reading_date');
  }

  // 7. 1 reading/slot/day
  const existingSlot = await readingRepository.findByUserDateAndSlot(
    userId,
    readingDate,
    slot,
    excludeId
  );
  if (existingSlot) {
    throw new AppError(getDuplicateSlotMessage(slot), 409, 'slot');
  }
}

function parsePositiveInt(raw: unknown, fieldName: 'page' | 'limit'): number | undefined {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw.trim())) {
    throw new AppError(
      `${fieldName === 'page' ? 'Page' : 'Limit'} must be a positive integer.`,
      400
    );
  }
  const parsed = Number(raw.trim());
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(
      `${fieldName === 'page' ? 'Page' : 'Limit'} must be a positive integer.`,
      400
    );
  }
  return parsed;
}

export const readingService = {
  async listReadings(
    userId: string,
    rawFilters: {
      date?: unknown;
      from?: unknown;
      to?: unknown;
      page?: unknown;
      limit?: unknown;
    }
  ): Promise<PaginatedReadingsResult> {
    const filters: ReadingFilters = {};

    if (rawFilters.date !== undefined && rawFilters.date !== '') {
      if (!isValidDateString(rawFilters.date)) {
        throw new AppError('Please enter a valid date.', 400, 'reading_date');
      }
      filters.date = rawFilters.date;
    } else {
      if (rawFilters.from !== undefined && rawFilters.from !== '') {
        if (!isValidDateString(rawFilters.from)) {
          throw new AppError('Please enter a valid date.', 400, 'reading_date');
        }
        filters.from = rawFilters.from;
      }
      if (rawFilters.to !== undefined && rawFilters.to !== '') {
        if (!isValidDateString(rawFilters.to)) {
          throw new AppError('Please enter a valid date.', 400, 'reading_date');
        }
        filters.to = rawFilters.to;
      }
    }

    const page = parsePositiveInt(rawFilters.page, 'page') ?? 1;
    const rawLimit = parsePositiveInt(rawFilters.limit, 'limit') ?? 20;
    const limit = Math.min(rawLimit, 100);

    const { readings, total } = await readingRepository.findPaginatedByUser(
      userId,
      filters,
      { page, limit }
    );

    return {
      readings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async createReading(userId: string, rawBody: unknown): Promise<Reading> {
    const validated = validateReadingFields(rawBody);
    await enforceDailyAndSlotConstraints(
      userId,
      validated.readingDate,
      validated.slot
    );

    return readingRepository.create({
      userId,
      readingDate: validated.readingDate,
      slot: validated.slot,
      value: validated.value,
    });
  },

  async updateReading(
    userId: string,
    id: string,
    rawBody: unknown
  ): Promise<Reading> {
    assertValidUuid(id);
    const existing = await readingRepository.findByIdAndUser(id, userId);
    if (!existing) {
      throw new AppError('Reading not found.', 404);
    }

    const validated = validateReadingFields(rawBody);
    await enforceDailyAndSlotConstraints(
      userId,
      validated.readingDate,
      validated.slot,
      id
    );

    const updated = await readingRepository.update({
      id,
      userId,
      readingDate: validated.readingDate,
      slot: validated.slot,
      value: validated.value,
    });
    if (!updated) {
      throw new AppError('Reading not found.', 404);
    }
    return updated;
  },

  async deleteReading(userId: string, id: string): Promise<void> {
    assertValidUuid(id);
    const deleted = await readingRepository.delete(id, userId);
    if (!deleted) {
      throw new AppError('Reading not found.', 404);
    }
  },
};
