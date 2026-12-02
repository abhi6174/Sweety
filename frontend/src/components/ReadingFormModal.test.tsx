import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api/client';
import { Reading } from '../types';
import { getTodayDateString } from '../utils/date';
import { ReadingFormModal } from './ReadingFormModal';

function getTomorrowDateString(): string {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return getTodayDateString(tomorrow);
}

describe('ReadingFormModal', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows exact error when submitting an empty glucose value', async () => {
    const user = userEvent.setup();
    render(
      <ReadingFormModal
        isOpen={true}
        initialReading={null}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Add Reading' }));

    expect(
      screen.getByText('Please enter a glucose value.')
    ).toBeInTheDocument();
  });

  it.each(['39', '601', '120.5'])(
    'shows range/integer error for invalid glucose value "%s"',
    async (badValue) => {
      const user = userEvent.setup();
      render(
        <ReadingFormModal
          isOpen={true}
          initialReading={null}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      );

      const valueInput = screen.getByLabelText('Glucose Value (mg/dl)');
      await user.clear(valueInput);
      await user.type(valueInput, badValue);
      await user.click(screen.getByRole('button', { name: 'Add Reading' }));

      expect(
        screen.getByText('Value must be between 40 and 600 mg/dl.')
      ).toBeInTheDocument();
    }
  );

  it('shows future date error when submitting tomorrow date', async () => {
    const user = userEvent.setup();
    render(
      <ReadingFormModal
        isOpen={true}
        initialReading={null}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    const dateInput = screen.getByLabelText('Date');
    const valueInput = screen.getByLabelText('Glucose Value (mg/dl)');

    await user.clear(dateInput);
    await user.type(dateInput, getTomorrowDateString());
    await user.type(valueInput, '115');
    await user.click(screen.getByRole('button', { name: 'Add Reading' }));

    expect(
      screen.getByText('Date cannot be in the future.')
    ).toBeInTheDocument();
  });

  it('submits a valid reading with expected { reading_date, slot, value } payload', async () => {
    const user = userEvent.setup();
    const today = getTodayDateString();
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        reading: {
          id: 'r-1',
          user_id: 'u-1',
          reading_date: today,
          slot: 'after_lunch',
          value: 138,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      },
    });

    render(
      <ReadingFormModal
        isOpen={true}
        initialReading={null}
        defaultDate={today}
        onClose={onClose}
        onSaved={onSaved}
      />
    );

    await user.selectOptions(screen.getByLabelText('Time Slot'), 'after_lunch');
    await user.type(screen.getByLabelText('Glucose Value (mg/dl)'), '138');
    await user.click(screen.getByRole('button', { name: 'Add Reading' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/readings', {
        reading_date: today,
        slot: 'after_lunch',
        value: 138,
      });
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('pre-fills form fields when editing an existing reading', () => {
    const existing: Reading = {
      id: 'r-edit-1',
      user_id: 'u-1',
      reading_date: '2026-10-15',
      slot: 'after_dinner',
      value: 142,
      created_at: '2026-10-15T18:00:00.000Z',
      updated_at: '2026-10-15T18:00:00.000Z',
    };

    render(
      <ReadingFormModal
        isOpen={true}
        initialReading={existing}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    expect(screen.getByText('Edit Glucose Reading')).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-15');
    expect(screen.getByLabelText('Time Slot')).toHaveValue('after_dinner');
    expect(screen.getByLabelText('Glucose Value (mg/dl)')).toHaveValue(142);
  });
});
