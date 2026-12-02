import { NextFunction, Request, Response } from 'express';
import { reportService } from '../services/report.service';
import { AppError } from '../utils/AppError';

export const reportController = {
  async getReports(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Authentication required.', 401);
      }
      const report = await reportService.getReports(req.user.id, req.query.date);
      res.status(200).json(report);
    } catch (err) {
      next(err);
    }
  },
};
