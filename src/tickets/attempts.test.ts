import { describe, expect, it } from 'vitest';
import { checkoutUrl } from './attempts';

describe('Переход к оплате', () => {
  it.each(['https://yoomoney.ru/checkout/payments/v2/contract?orderId=1', 'https://checkout.yookassa.ru/pay'])(
    'использует ссылку провайдера %s', url => expect(checkoutUrl(url)).toBe(url));
  it.each([null, 'javascript:void(0)', '//example.test', 'http://yookassa.ru/pay', 'https://yoomoney.ru.example.test',
    'https://user@yoomoney.ru', 'https://yoomoney.ru:8080', 'https://fake-yoomoney.ru'])(
    'отклоняет посторонний адрес %s', url => expect(checkoutUrl(url)).toBeNull());
});
