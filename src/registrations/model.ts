export const STATUS_LABELS = { going: 'Пойду', interested: 'Интересно' } as const;
export const VISIBILITY_LABELS = { public: 'Видно всем', friends_only: 'Только друзья', anonymous: 'Анонимно' } as const;
export const SOURCE_LABELS = { free_signup: 'Бесплатная запись', ticket: 'По билету' } as const;
export type RegistrationStatus = keyof typeof STATUS_LABELS;
export type Visibility = keyof typeof VISIBILITY_LABELS;
export const REGISTRATION_PAGE_SIZE = 12;
export const LIST_ERROR = 'Не удалось загрузить записи. Попробуйте позже.';
export const SAVE_ERROR = 'Не удалось сохранить запись. Попробуйте позже.';
export const CANCEL_ERROR = 'Не удалось отменить запись. Попробуйте позже.';
export const LOGIN_REQUIRED = 'Войдите, чтобы сохранить мероприятие в личном кабинете.';
export const CLOSED = 'Запись на мероприятие закрыта.';

// На сервере «сегодня» считается по Новосибирску, а не по часовому поясу браузера.
export function todayInNovosibirsk(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Novosibirsk', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}
export function registrationClosed(event: { date: string; status: string }, today = todayInNovosibirsk()): boolean {
  return event.date < today || event.status === 'held' || event.status === 'not_held';
}
export function requestBody(status: RegistrationStatus, visibility: Visibility) {
  return { status, visibility };
}
export class RegistrationApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message); this.name = 'RegistrationApiError';
  }
}
export function apiError(status: number, payload: unknown, fallback: string): RegistrationApiError {
  const error = payload && typeof payload === 'object' && 'error' in payload ? (payload as {error?: {code?: unknown; message?: unknown}}).error : undefined;
  const code = typeof error?.code === 'string' ? error.code : '';
  const messages: Record<string, string> = {
    event_finished: CLOSED,
    event_is_paid: 'Мероприятие платное. Для участия нужен билет.',
    event_not_found: 'Мероприятие недоступно.',
    registration_not_found: 'Вы не записаны на это мероприятие.',
    registration_from_ticket: 'Запись по купленному билету отменить нельзя.',
    validation_error: 'Проверьте параметры записи.',
  };
  const message = status === 401 ? LOGIN_REQUIRED : status === 403 ? 'У вас нет доступа к этой операции.' : status >= 500 ? fallback : Object.prototype.hasOwnProperty.call(messages, code) ? messages[code] : fallback;
  return new RegistrationApiError(status, code, message);
}
export function registrationError(reason: unknown, fallback: string): string {
  return reason instanceof RegistrationApiError ? reason.message : fallback;
}
// Нет GET по конкретному event_id: читаем страницы /me/registrations, пока не найдём запись.
export async function findRegistration<T extends {event_id: string}>(id: string, load: (page: number, size: number, signal?: AbortSignal) => Promise<{items: T[]; total: number; page: number; size: number}>, signal?: AbortSignal): Promise<T | null> {
  for (let page = 1; ; page++) {
    signal?.throwIfAborted();
    const result = await load(page, 100, signal);
    signal?.throwIfAborted();
    if (result.page !== page || !Number.isInteger(result.size) || result.size < 1 || !Number.isFinite(result.total) || result.total < 0) throw new Error(LIST_ERROR);
    const found = result.items.find(item => item.event_id === id);
    if (found) return found;
    if (page * result.size >= result.total) return null;
    // Несогласованный ответ нельзя интерпретировать как отсутствие записи.
    if (result.items.length === 0) throw new Error(LIST_ERROR);
  }
}
