import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { userRepository } from '../repositories/user.repository';
import { PublicUser } from '../types';
import { AppError } from '../utils/AppError';

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Please enter your name.' })
    .trim()
    .min(1, 'Please enter your name.')
    .max(100, 'Name must be 100 characters or fewer.'),
  email: z
    .string({ required_error: 'Please enter a valid email address.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(255, 'Email must be 255 characters or fewer.'),
  password: z
    .string({ required_error: 'Password must be at least 6 characters.' })
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Please enter your email address.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.'),
  password: z
    .string({ required_error: 'Please enter your password.' })
    .min(1, 'Please enter your password.'),
});

export interface AuthResult {
  token: string;
  user: PublicUser;
}

function signToken(userId: string): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: userId }, env.JWT_SECRET, options);
}

export const authService = {
  async register(rawInput: unknown): Promise<AuthResult> {
    const input = registerSchema.parse(rawInput);

    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'email');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
    });

    const token = signToken(user.id);
    return { token, user };
  },

  async login(rawInput: unknown): Promise<AuthResult> {
    const parsed = loginSchema.safeParse(rawInput);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const field = firstIssue?.path[0];
      throw new AppError(
        firstIssue?.message ?? 'Invalid email or password.',
        400,
        field === 'email' || field === 'password' ? field : undefined
      );
    }

    const { email, password } = parsed.data;
    const userRecord = await userRepository.findByEmail(email);
    if (!userRecord) {
      throw new AppError('Invalid email or password.', 401);
    }

    const isMatch = await bcrypt.compare(password, userRecord.password_hash);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401);
    }

    const user: PublicUser = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
    };
    const token = signToken(user.id);
    return { token, user };
  },
};
