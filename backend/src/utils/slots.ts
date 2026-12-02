import { ReadingSlot } from '../types';

export const READING_SLOTS: readonly ReadingSlot[] = [
  'morning_fasting',
  'after_breakfast',
  'after_lunch',
  'after_dinner',
] as const;

export const SLOT_LABELS: Record<ReadingSlot, string> = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

export const SLOT_ORDER: Record<ReadingSlot, number> = {
  morning_fasting: 1,
  after_breakfast: 2,
  after_lunch: 3,
  after_dinner: 4,
};

export function isValidSlot(slot: unknown): slot is ReadingSlot {
  return typeof slot === 'string' && READING_SLOTS.includes(slot as ReadingSlot);
}

export function getDuplicateSlotMessage(slot: ReadingSlot): string {
  const label = SLOT_LABELS[slot];
  const article = slot === 'morning_fasting' ? 'a' : 'an';
  return `You already have ${article} ${label} reading for this date.`;
}
