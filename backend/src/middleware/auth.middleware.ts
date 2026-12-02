import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { userRepository } from '../repositories/user.repository';
import { AppError } from '../utils/AppError';

interface TokenPayload {
  sub?: unknown;
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required.', 401);
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError('Authentication required.', 401);
    }

    let decoded: string | jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      throw new AppError('Invalid or expired token.', 401);
    }

    if (typeof decoded === 'string') {
      throw new AppError('Invalid token payload.', 401);
    }

    const payload = decoded as TokenPayload;
    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new AppError('Invalid token payload.', 401);
    }

    const user = await userRepository.findById(payload.sub);
    if (!user) {
      throw new AppError('User account not found.', 401);
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
