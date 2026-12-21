import type { components } from '../api/generated/moderation';
import { todayInNovosibirsk } from '../registrations/model';

export type Draft = {
  title: string; description: string; date: string; place_address: string; paid: boolean; price: string;
};
export type Issues = Partial<Record<keyof Draft, string>>;
export const initialDraft: Draft = { title: '', description: '', date: '', place_address: '', paid: false, price: '' };

// Считаем в целых копейках, без округления дробных рублей через float.
export function priceInKopecks(text: string): number | undefined {
  const match = /^(\d{1,10})(?:[,.](\d{1,2}))?$/.exec(text.trim());
  if (!match) return;
  const amount = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return amount > 0 && amount <= 999_999_999_999 ? amount : undefined;
}

export function prepare(draft: Draft, today = todayInNovosibirsk()): { errors: Issues; body?: components['schemas']['ApplicationCreate'] } {
  const errors: Issues = {};
  const title = draft.title.trim();
  const description = draft.description.trim();
  const place_address = draft.place_address.trim();
  const date = draft.date;
  if (!title || title.length > 255) errors.title = 'Введите название до 255 символов.';
  if (!description || description.length > 1000) errors.description = 'Добавьте описание до 1000 символов.';
  if (!place_address || place_address.length > 500) errors.place_address = 'Укажите место до 500 символов.';
  const parsed = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    errors.date = 'Выберите дату мероприятия.';
  } else if (date < today) errors.date = 'Эта дата уже прошла по времени Новосибирска.';
  const amount = draft.paid ? priceInKopecks(draft.price) : undefined;
  if (draft.paid && !amount) errors.price = 'Введите цену от 0,01 до 9 999 999 999,99 ₽ с точностью до копейки.';
  if (Object.keys(errors).length) return { errors };
  return { errors, body: { type: 'event', event: {
    title, description, place_address, date, is_free: !draft.paid,
    ...(amount ? { price: { amount, currency: 'RUB' as const } } : {}),
  } } };
}

export function serverIssues(details: {field: string; message: string}[] = []): Issues {
  const errors: Issues = {};
  for (const {field, message} of details) {
    const key = field.split('.')[1];
    if (['title', 'description', 'date', 'place_address', 'price'].includes(key)) errors[key as keyof Draft] = message;
  }
  return errors;
}
