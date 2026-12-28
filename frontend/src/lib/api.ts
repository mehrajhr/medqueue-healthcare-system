'use client';

import { getAccessToken } from './token-store';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}
type ApiOptions = Omit<RequestInit, 'body'> & { body?: unknown; token?: string | null };

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { body, token, headers: suppliedHeaders, ...requestOptions } = options;
  const headers = new Headers(suppliedHeaders);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  const accessToken = token === undefined ? getAccessToken() : token;
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path.startsWith('/') ? path : `/${path}`}`, {
      ...requestOptions, headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: requestOptions.cache ?? 'no-store',
    });
  } catch {
    throw new ApiError('Unable to reach MedQueue. Check your connection and try again.', 0, 'NETWORK_ERROR');
  }
  const payload = await response.json().catch(() => null) as { success?: boolean; message?: string; code?: string; data?: T } | null;
  if (!response.ok) throw new ApiError(payload?.message ?? 'The request could not be completed.', response.status, payload?.code);
  if (!payload || !('data' in payload)) return payload as T;
  return payload.data as T;
}
