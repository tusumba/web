import { describe, expect, it } from 'vitest';
import { initialDraft, prepare, priceInKopecks, serverIssues } from './model';

const draft = { ...initialDraft, title: ' Встреча ', description: ' Лекция ', date: '2027-01-01', place_address: ' НГУ ' };
describe('Предложение мероприятия', () => {
  it.each([['0,01', 1], ['350.5', 35050], ['99,99', 9999], ['9999999999.99', 999999999999], ['100', 10000]])(
    'отправляет %s в копейках', (text, expected) => expect(priceInKopecks(text)).toBe(expected));
  it.each(['', '0', '-1', '1e3', '100.005', '1,', '10000000000'])('отклоняет цену %s', text => {
    expect(prepare({ ...draft, paid: true, price: text }, draft.date).errors.price).toBeTruthy();
  });
  it('убирает пробелы и не отправляет старую цену после выбора бесплатного входа', () => {
    expect(prepare({ ...draft, price: '99.50' }, draft.date).body).toEqual({ type: 'event', event: {
      title: 'Встреча', description: 'Лекция', place_address: 'НГУ', date: draft.date, is_free: true,
    } });
  });
  it('проверяет обязательные поля, прошедшие и несуществующие даты', () => {
    expect(Object.keys(prepare(initialDraft).errors)).toHaveLength(4);
    expect(prepare({ ...draft, title: '   ' }, draft.date).errors.title).toBeTruthy();
    expect(prepare(draft, '2027-01-02').body).toBeUndefined();
    expect(prepare({ ...draft, date: '2027-02-29' }, draft.date).errors.date).toBeTruthy();
  });
  it('относит ошибку сервера к конкретному полю', () => {
    expect(serverIssues([{ field: 'event.price.amount', message: 'Цена' }])).toEqual({ price: 'Цена' });
  });
});
