import { Router } from 'express';
import { readingController } from '../controllers/reading.controller';
import { authMiddleware } from '../middleware/auth.middleware';

export const readingRoutes = Router();

readingRoutes.use(authMiddleware);

readingRoutes.get('/', readingController.list);
readingRoutes.post('/', readingController.create);
readingRoutes.put('/:id', readingController.update);
readingRoutes.delete('/:id', readingController.remove);
