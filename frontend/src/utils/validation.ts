import { ReadingSlot, SLOT_OPTIONS } from '../types';
import { getTodayDateString, isValidDateString } from './date';

export interface ValidationError {
  field: 'value' | 'reading_date' | 'slot' | 'name' | 'email' | 'password';
  message: string;
}

const VALID_SLOTS = new Set<string>(SLOT_OPTIONS.map((opt) => opt.value));

export function validateReadingForm(input: {
  value: string;
  reading_date: string;
  slot: string;
}): ValidationError | null {
  const trimmedValue = input.value.trim();
  if (!trimmedValue) {
    return { field: 'value', message: 'Please enter a glucose value.' };
  }

  const numericValue = Number(trimmedValue);
  if (!Number.isInteger(numericValue) || numericValue < 40 || numericValue > 600) {
    return {
      field: 'value',
      message: 'Value must be between 40 and 600 mg/dl.',
    };
  }

  if (!isValidDateString(input.reading_date)) {
    return { field: 'reading_date', message: 'Please enter a valid date.' };
  }

  if (input.reading_date > getTodayDateString()) {
    return { field: 'reading_date', message: 'Date cannot be in the future.' };
  }

  if (!VALID_SLOTS.has(input.slot as ReadingSlot)) {
    return { field: 'slot', message: 'Please select a valid time slot.' };
  }

  return null;
}

export function validateRegisterForm(input: {
  name: string;
  email: string;
  password: string;
}): ValidationError | null {
  if (!input.name.trim()) {
    return { field: 'name', message: 'Please enter your name.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return { field: 'email', message: 'Please enter a valid email address.' };
  }
  if (input.password.length < 6) {
    return { field: 'password', message: 'Password must be at least 6 characters.' };
  }
  return null;
}

export function validateLoginForm(input: {
  email: string;
  password: string;
}): ValidationError | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return { field: 'email', message: 'Please enter a valid email address.' };
  }
  if (!input.password) {
    return { field: 'password', message: 'Please enter your password.' };
  }
  return null;
}
