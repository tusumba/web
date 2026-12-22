import { useCallback, useRef, useState } from 'react';
import { apiBaseUrl, session } from '../api/client';
import { useResource } from '../clubs/useResource';

export async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const multipart = body instanceof FormData;
  const response = await session.authenticatedFetch(apiBaseUrl + '/v1/' + path, {
    method,
    signal,
    cache: 'no-store',
    headers: body && !multipart ? { 'Content-Type': 'application/json' } : {},
    body: multipart ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw new ApiFailure(response.status, error?.code, error?.message, error?.details?.[0]?.message);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly detail?: string,
  ) {
    super(message);
  }
}

export type Page<T> = { items: T[]; page: number; size: number; total: number };

export async function allPages<T>(path: string, signal?: AbortSignal) {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const data = await request<Page<T>>(
      path + (path.includes('?') ? '&' : '?') + 'page=' + page + '&size=100',
      'GET',
      undefined,
      signal,
    );
    if (!Array.isArray(data.items) || data.page !== page || !(data.size > 0)) throw new Error();
    items.push(...data.items);
    if (page * data.size >= data.total) return items;
    if (!data.items.length) throw new Error();
  }
}

export function useData<T>(path: string) {
  return useResource(
    path,
    useCallback((signal: AbortSignal) => request<T>(path, 'GET', undefined, signal), [path]),
  );
}

export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(
    action: () => Promise<void>,
    fallback = 'Не удалось сохранить изменения. Попробуйте позже.',
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof ApiFailure && e.status < 500 && e.message
          ? e.message
          : e instanceof UserError
            ? e.message
            : fallback,
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}
export class UserError extends Error {}
