import React, { useEffect, useState } from 'react';
import { apiClient, extractApiError } from '../api/client';
import { Reading, ReadingSlot, SLOT_OPTIONS } from '../types';
import { getTodayDateString } from '../utils/date';
import { validateReadingForm } from '../utils/validation';

interface ReadingFormModalProps {
  isOpen: boolean;
  initialReading: Reading | null;
  defaultDate?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function ReadingFormModal({
  isOpen,
  initialReading,
  defaultDate,
  onClose,
  onSaved,
}: ReadingFormModalProps) {
  const today = getTodayDateString();
  const isEditing = initialReading !== null;

  const [readingDate, setReadingDate] = useState<string>(defaultDate || today);
  const [slot, setSlot] = useState<ReadingSlot>('morning_fasting');
  const [value, setValue] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;

    if (initialReading) {
      setReadingDate(initialReading.reading_date);
      setSlot(initialReading.slot);
      setValue(String(initialReading.value));
    } else {
      setReadingDate(defaultDate && defaultDate <= today ? defaultDate : today);
      setSlot('morning_fasting');
      setValue('');
    }
    setFieldErrors({});
    setGeneralError('');
  }, [isOpen, initialReading, defaultDate, today]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldErrors({});
    setGeneralError('');

    const clientErr = validateReadingForm({
      value,
      reading_date: readingDate,
      slot,
    });
    if (clientErr) {
      setFieldErrors({ [clientErr.field]: clientErr.message });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        reading_date: readingDate,
        slot,
        value: Number(value.trim()),
      };

      if (isEditing && initialReading) {
        await apiClient.put(`/readings/${initialReading.id}`, payload);
      } else {
        await apiClient.post('/readings', payload);
      }

      onSaved();
      onClose();
    } catch (err) {
      const apiErr = extractApiError(err);
      if (apiErr.field) {
        setFieldErrors({ [apiErr.field]: apiErr.error });
      } else {
        setGeneralError(apiErr.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reading-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2
            id="reading-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            {isEditing ? 'Edit Glucose Reading' : 'Add Glucose Reading'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {generalError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {generalError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="reading-date"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Date
            </label>
            <input
              id="reading-date"
              type="date"
              max={today}
              value={readingDate}
              onChange={(e) => setReadingDate(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                fieldErrors.reading_date
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-emerald-200'
              }`}
            />
            {fieldErrors.reading_date && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.reading_date}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reading-slot"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Time Slot
            </label>
            <select
              id="reading-slot"
              value={slot}
              onChange={(e) => setSlot(e.target.value as ReadingSlot)}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                fieldErrors.slot
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-emerald-200'
              }`}
            >
              {SLOT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {fieldErrors.slot && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.slot}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reading-value"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Glucose Value (mg/dl)
            </label>
            <input
              id="reading-value"
              type="number"
              inputMode="numeric"
              min={40}
              max={600}
              step={1}
              placeholder="e.g. 112"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                fieldErrors.value
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-emerald-200'
              }`}
            />
            {fieldErrors.value && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.value}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Add Reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
