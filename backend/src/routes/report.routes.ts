import { Router } from 'express';
import { reportController } from '../controllers/report.controller';
import { authMiddleware } from '../middleware/auth.middleware';

export const reportRoutes = Router();

reportRoutes.use(authMiddleware);
reportRoutes.get('/', reportController.getReports);
