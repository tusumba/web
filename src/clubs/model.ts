export const PAGE_SIZE = 12;
export const MAX_QUERY = 100;
export const LOAD_ERROR = 'Не удалось загрузить данные. Попробуйте позже.';
export const NOT_FOUND = 'Секция недоступна.';

export function normalizeQuery(value: string): string {
  return value.trim().slice(0, MAX_QUERY);
}

export function parsePage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export function catalogParams(query: string, page: number) {
  const normalized = normalizeQuery(query);
  return { ...(normalized ? { query: normalized } : {}), page, size: PAGE_SIZE };
}

export function catalogSearch(query: string, page = 1): string {
  const params = new URLSearchParams();
  const normalized = normalizeQuery(query);
  if (normalized) params.set('query', normalized);
  if (page > 1) params.set('page', String(page));
  const result = params.toString();
  return result ? `?${result}` : '';
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}

export function isClubId(id: string): boolean {
  return /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id);
}

export class ClubsApiError extends Error {
  constructor(readonly status: number) {
    super(status === 404 ? NOT_FOUND : LOAD_ERROR);
    this.name = 'ClubsApiError';
  }
}

export function errorMessage(reason: unknown): string {
  return reason instanceof ClubsApiError ? reason.message : LOAD_ERROR;
}

export function isUnavailable(reason: unknown): boolean {
  return reason instanceof ClubsApiError && reason.status === 404;
}

export function safePhotoUrl(value: string | null | undefined, base: string): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value, base);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}

export function eventPrice(event: {is_free: boolean; price?: {amount: number; currency: 'RUB'} | null}): string {
  if (event.is_free) return 'Бесплатно';
  if (!event.price || !Number.isFinite(event.price.amount)) return 'Цена не указана';
  return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(event.price.amount / 100);
}
