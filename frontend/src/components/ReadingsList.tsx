import { useState } from 'react';
import { Reading, SLOT_LABELS } from '../types';
import { formatDisplayDate } from '../utils/date';

interface ReadingsListProps {
  readings: Reading[];
  onEdit: (reading: Reading) => void;
  onDelete: (id: string) => Promise<void>;
}

function getValueBadgeClass(value: number): string {
  if (value < 70) {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  if (value <= 140) {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  }
  if (value <= 180) {
    return 'bg-sky-50 text-sky-800 border-sky-200';
  }
  return 'bg-rose-50 text-rose-800 border-rose-200';
}

export function ReadingsList({ readings, onEdit, onDelete }: ReadingsListProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (readings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-base font-medium text-slate-700">
          No glucose readings found.
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Click &ldquo;Add Reading&rdquo; to log your first measurement.
        </p>
      </div>
    );
  }

  // Group readings by date while preserving backend DESC + slot sort order
  const grouped: Array<{ date: string; items: Reading[] }> = [];
  for (const reading of readings) {
    const lastGroup = grouped[grouped.length - 1];
    if (lastGroup && lastGroup.date === reading.reading_date) {
      lastGroup.items.push(reading);
    } else {
      grouped.push({ date: reading.reading_date, items: [reading] });
    }
  }

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {grouped.map((group) => (
        <section
          key={group.date}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3">
            <h3 className="text-sm font-semibold text-slate-800">
              {formatDisplayDate(group.date)}
            </h3>
            <span className="text-xs font-medium text-slate-500">
              {group.items.length} / 4 readings
            </span>
          </div>

          <ul className="divide-y divide-slate-100">
            {group.items.map((reading) => (
              <li
                key={reading.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex min-w-[96px] items-center justify-center rounded-lg border px-2.5 py-1 text-sm font-semibold ${getValueBadgeClass(
                      reading.value
                    )}`}
                  >
                    {reading.value} mg/dl
                  </span>
                  <span className="text-sm font-medium text-slate-700">
                    {SLOT_LABELS[reading.slot]}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {confirmDeleteId === reading.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-600">Delete?</span>
                      <button
                        type="button"
                        disabled={deletingId === reading.id}
                        onClick={() => void handleConfirmDelete(reading.id)}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {deletingId === reading.id ? 'Deleting...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === reading.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onEdit(reading)}
                        className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(reading.id)}
                        className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
