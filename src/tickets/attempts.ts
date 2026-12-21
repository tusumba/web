import { isClubId as isUuid } from '../clubs/model';

export const CHECKOUT_KEY = 'tusumba.checkout';
export type Attempt = {
  eventId: string; key: string; quantity: number; amount: number; purchaseId?: string;
};

// Храним только данные для повтора и возврата в текущей вкладке.
// Коды билетов и ссылки провайдера получаем заново у сервера.
export function attempts(): Attempt[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(CHECKOUT_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(a => a && isUuid(a.eventId) && isUuid(a.key) &&
      Number.isInteger(a.quantity) && a.quantity >= 1 && a.quantity <= 10 &&
      Number.isSafeInteger(a.amount) && a.amount > 0 && (!a.purchaseId || isUuid(a.purchaseId))) : [];
  } catch { return []; }
}

export function remember(attempt: Attempt) {
  const others = attempts().filter(a => a.eventId !== attempt.eventId);
  sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify([attempt, ...others]));
}

export function forget(id: string) {
  const rest = attempts().filter(a => a.key !== id && a.purchaseId !== id);
  if (rest.length) sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify(rest));
  else sessionStorage.removeItem(CHECKOUT_KEY);
}

export function checkoutUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const trusted = ['yoomoney.ru', 'yookassa.ru'].some(domain =>
      url.hostname === domain || url.hostname.endsWith('.' + domain));
    return url.protocol === 'https:' && trusted && !url.port && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
