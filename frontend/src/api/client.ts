import axios, { AxiosError } from 'axios';
import { ApiErrorPayload } from '../types';

export const TOKEN_STORAGE_KEY = 'sweety_token';
export const USER_STORAGE_KEY = 'sweety_user';
export const UNAUTHORIZED_EVENT = 'sweety:unauthorized';

const baseURL =
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    const requestUrl = error.config?.url ?? '';
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (error.response?.status === 401 && !isAuthEndpoint) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  }
);

export function extractApiError(err: unknown): ApiErrorPayload {
  if (axios.isAxiosError<ApiErrorPayload>(err)) {
    const data = err.response?.data;
    if (data && typeof data.error === 'string') {
      return {
        error: data.error,
        field: data.field,
      };
    }
    if (err.message) {
      return { error: err.message };
    }
  }
  return { error: 'Something went wrong. Please try again.' };
}
