import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, ErrorField } from '../utils/AppError';

interface PgErrorLike {
  code?: string;
  constraint?: string;
}

function isPgError(err: unknown): err is PgErrorLike {
  return typeof err === 'object' && err !== null && 'code' in err;
}

const KNOWN_FIELDS: readonly ErrorField[] = [
  'name',
  'email',
  'password',
  'value',
  'reading_date',
  'slot',
];

function toErrorField(raw: unknown): ErrorField | undefined {
  if (typeof raw === 'string' && KNOWN_FIELDS.includes(raw as ErrorField)) {
    return raw as ErrorField;
  }
  return undefined;
}

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.field ? { field: err.field } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const field = toErrorField(firstIssue?.path[0]);
    res.status(400).json({
      error: firstIssue?.message ?? 'Validation failed.',
      ...(field ? { field } : {}),
    });
    return;
  }

  if (isPgError(err)) {
    if (err.code === '23505') {
      if (err.constraint === 'users_email_key') {
        res.status(409).json({
          error: 'An account with this email already exists.',
          field: 'email',
        });
        return;
      }
      if (err.constraint === 'unique_user_date_slot') {
        res.status(409).json({
          error: 'A reading for this date and slot already exists.',
          field: 'slot',
        });
        return;
      }
      res.status(409).json({ error: 'Duplicate resource conflict.' });
      return;
    }

    if (err.code === '22P02') {
      res.status(400).json({ error: 'Invalid identifier format.' });
      return;
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }
  res.status(500).json({ error: 'Internal server error.' });
}
