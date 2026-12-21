import { parsePage } from '../clubs/model';

export const EVENT_PAGE_SIZE = 12;
export const EVENT_LOAD_ERROR = 'Не удалось загрузить мероприятия. Попробуйте позже.';
export const EVENT_UNAVAILABLE = 'Мероприятие недоступно.';
export const STATUS_LABELS = {
  not_confirmed: 'Не подтверждено', confirmed: 'Подтверждено',
  held: 'Состоялось', not_held: 'Не состоялось',
} as const;
export type EventStatus = keyof typeof STATUS_LABELS;
export type Filters = { query: string; price: '' | 'free' | 'paid'; dateFrom: string; dateTo: string; place: string; statuses: EventStatus[] };
export const EMPTY_FILTERS: Filters = { query: '', price: '', dateFrom: '', dateTo: '', place: '', statuses: [] };
export function isEventStatus(value: string): value is EventStatus {
  return Object.prototype.hasOwnProperty.call(STATUS_LABELS, value);
}
function validDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return '';
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : '';
}
export function normalizeFilters(filters: Filters): Filters {
  return { query: filters.query.trim().slice(0, 100), price: filters.price,
    dateFrom: validDate(filters.dateFrom), dateTo: validDate(filters.dateTo),
    place: filters.place.trim().slice(0, 200),
    statuses: (Object.keys(STATUS_LABELS) as EventStatus[]).filter(s => filters.statuses.includes(s)) };
}
export function readFilters(params: URLSearchParams) {
  const price = params.get('is_free');
  return { filters: normalizeFilters({ query: params.get('query') ?? '', price: price === 'true' ? 'free' : price === 'false' ? 'paid' : '',
    dateFrom: params.get('date_from') ?? '', dateTo: params.get('date_to') ?? '', place: params.get('place') ?? '', statuses: params.getAll('status').filter(isEventStatus) }), page: parsePage(params.get('page')) };
}
export function filterError(filters: Filters): string {
  if ((filters.dateFrom && !validDate(filters.dateFrom)) || (filters.dateTo && !validDate(filters.dateTo))) return 'Укажите корректные даты.';
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) return 'Дата окончания не может быть раньше даты начала.';
  return '';
}
export function eventParams(filters: Filters, page: number) {
  const f = normalizeFilters(filters);
  return { ...(f.query ? {query: f.query} : {}), ...(f.price ? {is_free: f.price === 'free'} : {}),
    ...(f.dateFrom ? {date_from: f.dateFrom} : {}), ...(f.dateTo ? {date_to: f.dateTo} : {}),
    ...(f.place ? {place: f.place} : {}), ...(f.statuses.length ? {status: f.statuses} : {}), page, size: EVENT_PAGE_SIZE };
}
export function eventSearch(filters: Filters, page = 1): URLSearchParams {
  const f = eventParams(filters, page);
  const p = new URLSearchParams();
  if (f.query) p.set('query', f.query);
  if (f.is_free !== undefined) p.set('is_free', String(f.is_free));
  if (f.date_from) p.set('date_from', f.date_from);
  if (f.date_to) p.set('date_to', f.date_to);
  if (f.place) p.set('place', f.place);
  for (const status of f.status ?? []) p.append('status', status);
  if (page > 1) p.set('page', String(page));
  return p;
}
export function hasFilters(filters: Filters) { return eventSearch(filters).size > 0; }
export function formatDate(date: string): string {
  return validDate(date) ? new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(date + 'T00:00:00Z')) : date;
}
export class EventsApiError extends Error {
  constructor(readonly status: number) { super(status === 404 ? EVENT_UNAVAILABLE : EVENT_LOAD_ERROR); this.name = 'EventsApiError'; }
}
export function isEventUnavailable(error: unknown) { return error instanceof EventsApiError && error.status === 404; }
export function eventBack(state: unknown): string {
  if (!state || typeof state !== 'object') return '/events';
  const s = state as { eventCatalog?: unknown; clubId?: unknown; clubCatalog?: unknown; fromRegistrations?: unknown };
  if (s.fromRegistrations === true) return '/account/registrations';
  if (typeof s.clubId === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(s.clubId)) return `/clubs/${s.clubId}`;
  return '/events' + (typeof s.eventCatalog === 'string' && s.eventCatalog.startsWith('?') ? s.eventCatalog : '');
}
