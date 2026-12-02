import { NextFunction, Request, Response } from 'express';
import { readingService } from '../services/reading.service';
import { AppError } from '../utils/AppError';

function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required.', 401);
  }
  return req.user.id;
}

export const readingController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const result = await readingService.listReadings(userId, {
        date: req.query.date,
        from: req.query.from,
        to: req.query.to,
        page: req.query.page,
        limit: req.query.limit,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const reading = await readingService.createReading(userId, req.body);
      res.status(201).json({ reading });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const reading = await readingService.updateReading(
        userId,
        String(req.params.id ?? ''),
        req.body
      );
      res.status(200).json({ reading });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      await readingService.deleteReading(userId, String(req.params.id ?? ''));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
};
