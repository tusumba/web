import { expect, test, type Page } from '@playwright/test';
import { id, mockApi, restoreSession } from './fixtures';

const order = '44444444-4444-4444-8444-444444444444';
const ticketId = '55555555-5555-4555-8555-555555555555';
const now = '2026-12-01T04:00:00Z';
const money = (amount: number) => ({ amount, currency: 'RUB' });
const paid = {
  id, title: 'Отчётный концерт хора НГУ', place_address: 'Новосибирск, Дом учёных', date: '2099-12-25',
  description: 'Вечерняя программа студенческого хора.', organizer: { type: 'user' },
  status: 'confirmed', is_free: false, price: money(30050), version_no: 1, current_version_id: order,
};
const ticket = { id: ticketId, event_id: id, price: paid.price, code: 'ABC-123-456', purchased_at: now };
const checkout = 'https://yoomoney.ru/checkout/test';
const pending = {
  id: order, event_id: id, status: 'pending', quantity: 1, total: paid.price,
  expires_at: '2099-12-25T12:15:00Z', created_at: now, confirmation_url: checkout,
};
const settings = { event_id: id, price: paid.price, quantity: 100, available: 20, sales_open: true };
const list = (items: unknown[]) => ({ items, page: 1, total: items.length, size: 10 });
const eventPath = '/events/' + id;
const purchaseUrl = '**/v1/events/' + id + '/purchases';
const statusUrl = '**/v1/purchases/' + order;
const settingsUrl = '**/v1/events/' + id + '/ticket-settings';

async function setup(page: Page, role?: string) {
  await mockApi(page, 'user');
  await page.route('**/v1/events/' + id, route => route.fulfill({ json: {
    ...paid, my_role: route.request().headers().authorization ? role : undefined,
  } }));
  await page.route(settingsUrl, route => route.request().headers().authorization ?
    route.fulfill({ json: settings }) : route.fulfill({ status: 401, json: {} }));
  await page.route('**/v1/me/tickets?*', route => route.fulfill({ json: list([ticket]) }));
  await page.route('**/v1/tickets/' + ticketId, route => route.fulfill({ json: { ...ticket, event: paid } }));
  await page.route('**/v1/me/applications?*', route => route.fulfill({ json: list([]) }));
  // Даже при регрессии тестовый браузер не обращается к настоящему платёжному провайдеру.
  await page.route('https://**/*', route => route.abort());
}
async function signIn(page: Page) {
  await page.locator('#login').fill('test_user');
  await page.locator('#password').fill('test-only');
  await page.getByRole('button', { name: 'Войти' }).click();
}

async function fillProposal(page: Page) {
  await page.locator('#proposal-title').fill(' Вечер настольных игр ');
  await page.locator('#proposal-description').fill('Знакомство с новыми играми');
  await page.locator('#proposal-date').fill('2099-12-31');
  await page.locator('#proposal-place_address').fill('НГУ');
}

for (const width of [320, 360, 390, 560, 768, 851, 1024, 1440]) {
  test('Билеты и заявки без выхода за границы экрана ' + width, async ({ page }) => {
    await setup(page, 'owner');
    await restoreSession(page);
    await page.setViewportSize({ width, height: 800 });
    await page.route(statusUrl, route => route.fulfill({ json: { ...pending, status: 'paid', tickets: [ticket] } }));
    const screens = [
      ['/events/new', '#proposal-title'], [eventPath, '.ticket-order'], ['/account/tickets', '.ticket-card h2'],
      ['/account/applications', '.proposal-page h1'], ['/purchases/' + order, '.ticket-code'],
    ];
    for (const [url, element] of screens) {
      await page.goto(url);
      await expect(page.locator(element)).toBeVisible();
      if (url === eventPath) await page.locator('.sale-settings summary').click();
      if (url === '/events/new') {
        await page.getByText('Платное', { exact: true }).click();
        if (width <= 560) await expect(page.getByText('Отправить на модерацию')).toHaveCSS('flex-basis', '100%');
      }
      const clipped = await page.evaluate(() => {
        const bad = document.documentElement.scrollWidth > innerWidth ? ['page'] : [];
        for (const node of document.querySelectorAll('input,button,textarea,select,summary,a,h1,h2')) {
          const box = node.getBoundingClientRect();
          if (box.width && (box.left < -1 || box.right > innerWidth + 1)) bad.push(node.outerHTML.slice(0, 60));
        }
        return bad;
      });
      expect(clipped, url).toEqual([]);
    }
  });
}

test('Вход из платной карточки, два билета, возврат, подтверждение и коды после F5', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 360, height: 780 });
  let calls = 0;
  let checks = 0;
  const second = { ...ticket, id: order, code: 'SECOND-CODE' };
  const purchase = { ...pending, quantity: 2, total: money(60100) };
  await page.route(purchaseUrl, route => {
    const req = route.request();
    expect(req.method()).toBe('POST');
    expect(req.headers().authorization).toMatch(/^Bearer /);
    expect(req.headers()['idempotency-key']).toMatch(/^[a-f0-9-]{36}$/);
    expect(req.postDataJSON()).toEqual({ quantity: 2 });
    calls++;
    return route.fulfill({ status: 201, json: purchase });
  });
  await page.route(checkout, route => {
    expect(route.request().headers().authorization).toBeUndefined();
    return route.fulfill({ contentType: 'text/html', body: '<a href="http://127.0.0.1:4173/purchases/' + order + '">Return</a>' });
  });
  await page.route(statusUrl, route => route.fulfill({ json: ++checks === 1 ? purchase :
    { ...purchase, status: 'paid', tickets: [ticket, second] } }));
  await page.route('**/v1/me/tickets?*', route => route.fulfill({ json: list([ticket, second]) }));
  await page.route('**/v1/tickets/' + order, route => route.fulfill({ json: { ...second, event: paid } }));
  await page.goto(eventPath);
  await page.getByText('Войти, чтобы оплатить билет').click();
  await signIn(page);
  await expect(page).toHaveURL(eventPath);
  await expect(page.locator('.sale-settings, .reg-form')).toHaveCount(0);
  await expect(page.locator('.ticket-order option')).toHaveCount(10);
  await page.getByLabel('Количество').selectOption('2');
  await expect(page.locator('.ticket-total')).toContainText('601,00');
  await page.getByText('Оплатить билеты').evaluate(el => { (el as HTMLElement).click(); (el as HTMLElement).click(); });
  await page.getByText('Return').click();
  await expect(page.getByText('Ожидаем подтверждения оплаты')).toBeVisible();
  await expect(page.getByText('Оплата прошла')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('.ticket-code')).toHaveCount(2);
  expect(calls).toBe(1);
  expect(checks).toBe(2);
  expect(await page.evaluate(() => sessionStorage.getItem('tusumba.checkout'))).toBeNull();
  await page.getByText('Мои билеты', { exact: true }).click();
  await page.reload();
  await page.getByText('Показать код билета').first().click();
  await expect(page.getByText(ticket.code)).toBeVisible();
  await expect(page.locator('.ticket-card h2')).toHaveCount(2);
});

test('Обрыв после POST и F5 сохраняют ключ и количество без второго резерва', async ({ page }) => {
  await setup(page);
  await restoreSession(page);
  const keys: string[] = [];
  await page.route(purchaseUrl, route => {
    const request = route.request();
    keys.push(request.headers()['idempotency-key']);
    expect(request.postDataJSON()).toEqual({ quantity: 1 });
    return keys.length === 1 ? route.abort() : route.fulfill({ json: { ...pending, status: 'paid' } });
  });
  await page.route(statusUrl, route => route.fulfill({ json: { ...pending, status: 'paid', tickets: [ticket] } }));
  await page.goto(eventPath);
  await page.getByText('Оплатить билет', { exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('резерва');
  await page.reload();
  await page.getByText('Повторить запрос').click();
  await expect(page.getByText('Оплата прошла')).toBeVisible();
  expect(keys[0]).toBeTruthy();
  expect(keys).toEqual([keys[0], keys[0]]);
});

test('Продажи не настроены, владелец открывает продажу и обновляет остаток', async ({ page }) => {
  await setup(page, 'owner');
  await restoreSession(page);
  let opened = false;
  await page.route(settingsUrl, route => {
    if (route.request().method() === 'PUT') {
      expect(route.request().postDataJSON()).toEqual({ quantity: 3, sales_open: true, price: paid.price });
      opened = true;
    }
    return opened ? route.fulfill({ json: { ...settings, quantity: 3, available: 3 } }) :
      route.fulfill({ status: 404, json: { error: { code: 'ticket_settings_not_found' } } });
  });
  await page.goto(eventPath);
  await expect(page.getByText('Продажа билетов ещё не настроена.')).toBeVisible();
  await page.getByText('Настроить продажу билетов').click();
  await page.getByLabel('Всего билетов').fill('3');
  await page.getByLabel('Открыть продажу').check();
  await page.getByText('Сохранить настройки').click();
  await expect(page.locator('.ticket-order option')).toHaveCount(3);
  await expect(page.getByText('Оплатить билет', { exact: true })).toBeVisible();
});

test('Покупатель не может менять настройки, при конфликте остаток запрашивается заново', async ({ page }) => {
  await setup(page, 'editor');
  await restoreSession(page);
  let sold = false;
  await page.route(settingsUrl, route => route.fulfill({ json: { ...settings, available: sold ? 0 : 1 } }));
  await page.route(purchaseUrl, route => {
    sold = true;
    return route.fulfill({ status: 409, json: { error: { code: 'tickets_sold_out' } } });
  });
  await page.goto(eventPath);
  await expect(page.locator('.ticket-order option')).toHaveCount(1);
  await expect(page.locator('.sale-settings')).toHaveCount(0);
  await page.getByText('Оплатить билет').click();
  await expect(page.getByText('Недостаточно доступных билетов.')).toBeVisible();
  await expect(page.getByText('Билеты закончились.')).toBeVisible();
  await expect(page.getByText('Оплатить билет')).toHaveCount(0);
});

for (const [status, message] of [['expired', 'Покупка отменена. Билет не создан.'], ['failed', 'Оплата не прошла. Попробуйте ещё раз.']]) {
  test('Провайдер вернул пользователя, итог операции ' + status, async ({ page }) => {
    await setup(page);
    await restoreSession(page);
    await page.route(statusUrl, route => route.fulfill({ json: { ...pending, status } }));
    await page.goto('/?purchase_id=' + order + '&status=paid');
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.locator('.ticket-code')).toHaveCount(0);
    await page.getByText('К мероприятию').click();
    await expect(page.getByText('Оплатить билет')).toBeVisible();
  });
}

test('Заявка гостя после входа, проверка полей, платная заявка, последующее одобрение', async ({ page }) => {
  await setup(page);
  let published = false;
  let submissions = 0;
  const event = { title: 'Вечер настольных игр', description: 'Знакомство с новыми играми',
    date: '2099-12-31', place_address: 'НГУ', is_free: false, price: money(35005) };
  const item = { id: order, type: 'event', created_at: now, event, status: 'on_review' };
  await page.route('**/v1/applications', route => {
    const request = route.request();
    submissions++;
    expect(request.method()).toBe('POST');
    expect(request.headers().authorization).toMatch(/^Bearer /);
    expect(request.postDataJSON()).toEqual({ type: 'event', event });
    return route.fulfill({ status: 201, json: item });
  });
  await page.route('**/v1/me/applications?*', route => {
    expect(new URL(route.request().url()).searchParams.get('type')).toBe('event');
    return route.fulfill({ json: list([published ? { ...item, status: 'approved', result_object_id: id } : item]) });
  });
  await page.goto('/events');
  await page.getByText('Предложить мероприятие').click();
  await signIn(page);
  await expect(page).toHaveURL('/events/new');
  await page.getByText('Отправить на модерацию').click();
  await expect(page.locator('#proposal-title')).toBeFocused();
  await fillProposal(page);
  await page.getByText('Платное', { exact: true }).click();
  await page.locator('#proposal-price').fill('0');
  await page.getByText('Отправить на модерацию').click();
  await expect(page.locator('#price-error')).toBeVisible();
  expect(submissions).toBe(0);
  await page.locator('#proposal-price').fill('350,05');
  await page.getByText('Отправить на модерацию').click();
  await expect(page.getByText('Заявка отправлена на модерацию.')).toBeVisible();
  await expect(page.getByText('На проверке')).toBeVisible();
  expect(submissions).toBe(1);
  published = true;
  await page.getByText('Обновить', { exact: true }).click();
  await page.getByText('Открыть мероприятие').click();
  await expect(page).toHaveURL(eventPath);
});

test('Обычный пользователь из профиля, бесплатная заявка и ответы 422 и 409', async ({ page }) => {
  await setup(page);
  await restoreSession(page);
  let calls = 0;
  await page.route('**/v1/applications', route => {
    const body = route.request().postDataJSON();
    expect(body.event.is_free).toBe(true);
    expect(body.event.price).toBeUndefined();
    return ++calls === 1 ? route.fulfill({ status: 422, json: {
      error: { details: [{ field: 'event.title', message: 'Уточните название' }] },
    } }) : route.fulfill({ status: 409, json: { error: { code: 'application_duplicate' } } });
  });
  await page.goto('/account');
  await page.getByText('Предложить мероприятие').click();
  await fillProposal(page);
  await page.getByText('Отправить на модерацию').click();
  await expect(page.getByText('Уточните название')).toBeVisible();
  await page.locator('#proposal-title').fill('Вечер игр');
  await page.getByText('Отправить на модерацию').click();
  await expect(page.getByRole('alert')).toContainText('уже на проверке');
  await expect(page.locator('#proposal-place_address')).toHaveValue('НГУ');
});

test('Возврат назад с оплаты не создаёт ещё одну покупку', async ({ page }) => {
  await setup(page);
  await restoreSession(page);
  let orders = 0;
  let checks = 0;
  await page.route(purchaseUrl, route => {
    orders++;
    return route.fulfill({ json: pending, status: 201 });
  });
  await page.route(checkout, route => route.fulfill({ contentType: 'text/html', body: 'Test checkout' }));
  await page.route(statusUrl, route => {
    checks++;
    return route.fulfill({ json: pending });
  });
  await page.goto(eventPath);
  await page.getByText('Оплатить билет').click();
  await expect(page.getByText('Test checkout')).toBeVisible();
  expect(checks).toBe(0);
  await page.goBack();
  await expect(page.getByText('Ожидаем подтверждения оплаты')).toBeVisible();
  await expect(page.getByText('Перейти к оплате')).toHaveAttribute('href', checkout);
  expect(orders).toBe(1);
});

test('При изменении цены во время резерва показывается новая сумма без автоматического перехода', async ({ page }) => {
  await setup(page);
  await restoreSession(page);
  const updated = { ...pending, total: money(45000) };
  await page.route(purchaseUrl, route => route.fulfill({ json: updated, status: 201 }));
  await page.route(statusUrl, route => route.fulfill({ json: updated }));
  await page.goto(eventPath);
  await page.getByText('Оплатить билет').click();
  await expect(page.getByRole('alert')).toContainText('Цена изменилась');
  await expect(page.locator('.ticket-result')).toContainText('450,00');
  await expect(page.getByText('Перейти к оплате')).toHaveAttribute('href', checkout);
  await expect(page).toHaveURL(eventPath);
  await page.goto('/account/tickets');
  await expect(page.locator('.reg-actions')).toContainText('450,00');
  await page.goto('/account');
  await page.getByText('Выйти из аккаунта').click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tusumba.checkout'))).toBeNull();
});

test('Отказ провайдера при создании платежа возвращает пользователя к выбору билетов', async ({ page }) => {
  await setup(page);
  await restoreSession(page);
  await page.route(purchaseUrl, route => route.fulfill({ status: 502, json: { error: { code: 'payment_provider_error' } } }));
  await page.goto(eventPath);
  await page.getByText('Оплатить билет').click();
  await expect(page.getByRole('alert')).toContainText('Оплата не прошла');
  await expect(page.getByText('Оплатить билет')).toBeEnabled();
  expect(await page.evaluate(() => sessionStorage.getItem('tusumba.checkout'))).toBeNull();
});

test('Бесплатная заявка без цены и комментарий при отклонении', async ({ page }) => {
  await setup(page);
  await restoreSession(page);
  const event = { title: 'Вечер настольных игр', description: 'Знакомство с новыми играми',
    date: '2099-12-31', place_address: 'НГУ', is_free: true };
  const item = { id: order, type: 'event', created_at: now, event, status: 'on_review' };
  let reviewed = false;
  await page.route('**/v1/applications', route => {
    expect(route.request().postDataJSON()).toEqual({ type: 'event', event });
    return route.fulfill({ json: item, status: 201 });
  });
  await page.route('**/v1/me/applications?*', route => route.fulfill({ json: list([
    reviewed ? { ...item, status: 'rejected', moderator_comment: 'Уточните номер аудитории.' } : item,
  ]) }));
  await page.goto('/events/new');
  await fillProposal(page);
  await page.getByText('Отправить на модерацию').click();
  await expect(page.getByText('На проверке')).toBeVisible();
  reviewed = true;
  await page.getByText('Обновить', { exact: true }).click();
  await expect(page.getByText('Отклонена')).toBeVisible();
  await expect(page.getByText('Уточните номер аудитории.')).toBeVisible();
  await expect(page.getByText('Открыть мероприятие')).toHaveCount(0);
});
