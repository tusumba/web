import { test, expect } from '@playwright/test';
import { id, mockApi, restoreSession } from './fixtures';

const list = (items: unknown[]) => ({ items, total: items.length, page: 1, size: 100 });
const event = {
  id,
  title: 'Мастерская',
  description: 'Новая встреча',
  date: '2099-12-01',
  place_address: 'НГУ',
  is_free: true,
  status: 'confirmed',
  organizer: { type: 'user' },
  my_role: 'owner',
};
const club = { id, name: 'Хор', description: 'Встречи хора', contacts: {}, is_admin: true };
test.beforeEach(async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  await page.route('**/v1/events/' + id, (r) => r.fulfill({ json: event }));
  await page.route('**/v1/clubs/' + id, (r) => r.fulfill({ json: club }));
  await page.route('**/v1/events/*/friends-going?*', (r) =>
    r.fulfill({ json: list([{ user_id: id, status: 'going' }]) }),
  );
});

test('Почта сохраняет настройку Android и откатывается при ошибке', async ({ page }) => {
  let writes = 0;
  await page.route('**/v1/me/notification-settings', (r) => {
    if (r.request().method() === 'GET')
      return r.fulfill({ json: { push_enabled: true, email_enabled: false } });
    writes++;
    expect(r.request().postDataJSON().push_enabled).toBe(true);
    return writes === 1
      ? r.fulfill({ status: 503, json: {} })
      : r.fulfill({ json: r.request().postDataJSON() });
  });
  await page.goto('/account/notifications');
  const box = page.getByRole('checkbox');
  await box.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
});

test('Карта, приглашение друга и статус жалобы', async ({ page }) => {
  await page.route('**/v1/events/*/invitations', (r) => {
    expect(r.request().postDataJSON()).toEqual({ to_user_id: id });
    return r.fulfill({ json: { id }, status: 201 });
  });
  await page.route('**/v1/complaints', (r) => {
    expect(r.request().postDataJSON()).toEqual({ target_type: 'event', target_id: id, reason: 'spam' });
    return r.fulfill({ json: { id }, status: 201 });
  });
  await page.route('**/v1/me/complaints/' + id, (r) =>
    r.fulfill({
      json: {
        id,
        target_type: 'event',
        target_id: id,
        reason: 'spam',
        status: 'new',
        created_at: '2026-01-02T00:00:00Z',
      },
    }),
  );
  await page.goto('/events/' + id);
  await expect(page.locator('a[href*="yandex.ru/maps"]')).toBeVisible();
  await page.getByLabel('Выберите друга').selectOption(id);
  await page.getByText('Пригласить друга').click();
  await expect(page.getByText('Приглашение уже отправлено.')).toBeVisible();
  await page.getByText('Пожаловаться', { exact: true }).click();
  await page.getByLabel('Причина').selectOption('spam');
  await page.getByText('Отправить жалобу').click();
  await expect(page.getByText('Новая', { exact: true })).toBeVisible();
});

test('Участники, защита владельца и сохранение мероприятия на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route('**/v1/events/*/participants?*', (r) =>
    r.fulfill({
      json: list([
        {
          registration_id: id,
          user_id: 'secret-id',
          visibility: 'anonymous',
          source: 'free_signup',
          status: 'going',
        },
      ]),
    }),
  );
  await page.route('**/v1/events/*/team', (r) =>
    r.fulfill({ json: { members: [{ user_id: id, role: 'owner' }], invitations: [] } }),
  );
  let title = event.title;
  await page.route('**/v1/events/' + id, (r) => {
    if (r.request().method() === 'PATCH') title = r.request().postDataJSON().title;
    return r.fulfill({ json: { ...event, title } });
  });
  await page.goto('/events/' + id);
  await page.getByText('Участники', { exact: true }).click();
  await expect(page.getByText('Анонимный участник')).toBeVisible();
  await expect(page.getByText('secret-id')).toHaveCount(0);
  await page.getByText('Команда', { exact: true }).click();
  await expect(page.getByText('Единственный владелец')).toBeVisible();
  await expect(page.getByText('Удалить', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByText('Редактировать', { exact: true }).click();
  await page.getByLabel('Название').fill('Лекция');
  await page.getByText('Сохранить изменения').click();
  await expect(page.locator('h1')).toHaveText('Лекция');
});

test('Статистика секции и выбор организатора', async ({ page }) => {
  await page.route('**/v1/clubs?*', (r) => r.fulfill({ json: list([club]) }));
  await page.route('**/v1/clubs/*/stats', (r) =>
    r.fulfill({
      json: { partial: true, events_total: 1, events: [{ event_id: id, title: 'Встреча', is_free: true }] },
    }),
  );
  await page.goto('/clubs/' + id);
  await page.getByText('Статистика', { exact: true }).click();
  await expect(page.getByText('Часть данных временно недоступна.')).toBeVisible();
  await expect(page.getByText(/Выручка/)).toHaveCount(0);
  await page.goto('/events/new');
  await page.getByLabel('Организатор').selectOption(id);
  await expect(page.getByLabel('Организатор')).toHaveValue(id);
});

test('Заявка на секцию открывает правильный список', async ({ page }) => {
  await page.route('**/v1/applications', (r) => {
    expect(r.request().postDataJSON()).toMatchObject({ type: 'club_page', club_page: { name: 'Кино' } });
    return r.fulfill({ json: { id }, status: 201 });
  });
  await page.route('**/v1/me/applications?*', (r) => r.fulfill({ json: list([]) }));
  await page.goto('/account/clubs/new');
  await page.getByLabel('Название секции').fill('Кино');
  await page.getByLabel('Описание').fill('Клуб кино');
  await page.getByText('Отправить на модерацию').click();
  await expect(page).toHaveURL('/account/applications?type=club_page');
});

test('Настройки учитывают проданные билеты, отмена возвращает исходное количество', async ({ page }) => {
  const price = { amount: 50000, currency: 'RUB' };
  await page.route('**/v1/events/' + id, (r) => r.fulfill({ json: { ...event, is_free: false, price } }));
  await page.route('**/v1/events/*/ticket-settings', (r) =>
    r.fulfill({ json: { event_id: id, price, quantity: 10, available: 4, sales_open: true } }),
  );
  await page.route('**/v1/events/*/stats/sales', (r) =>
    r.fulfill({ json: { tickets_sold: 5, revenue: { amount: 250000 } } }),
  );
  await page.goto('/events/' + id);
  await expect(page.getByText(/Продано билетов · 5/)).toBeVisible();
  await page.getByText('Настроить продажу билетов').click();
  await page.getByLabel('Всего билетов').fill('4');
  await page.getByText('Сохранить настройки').click();
  await expect(page.getByText(/меньше уже проданного/)).toBeVisible();
  await page.getByText('Отмена', { exact: true }).click();
  await page.getByText('Настроить продажу билетов').click();
  await expect(page.getByLabel('Всего билетов')).toHaveValue('10');
});

test('Билет и бесплатная запись видны вместе без повторной платной записи', async ({ page }) => {
  const ticket = {
    id,
    event_id: id,
    code: 'A123',
    price: { amount: 500 },
    purchased_at: '2026-01-02T00:00:00Z',
  };
  const record = { id, event_id: id, status: 'going', visibility: 'public' };
  await page.route('**/v1/me/tickets?*', (r) => r.fulfill({ json: list([ticket]) }));
  await page.route('**/v1/tickets/' + id, (r) => r.fulfill({ json: { ...ticket, event } }));
  await page.route('**/v1/me/registrations?*', (r) =>
    r.fulfill({
      json: list([
        { ...record, source: 'ticket' },
        { ...record, source: 'free_signup' },
      ]),
    }),
  );
  await page.goto('/account/tickets');
  await page.getByText('Показать код билета').click();
  await expect(page.getByText('A123')).toBeVisible();
  await expect(page.locator('.reg-card')).toHaveCount(1);
});

test('Принятие приглашения в команду', async ({ page }) => {
  let accepted = false;
  await page.route('**/v1/team-invitations?*', (r) =>
    r.fulfill({
      json: list(
        accepted ? [] : [{ id, event_id: id, event_title: 'Встреча', role: 'editor', status: 'pending' }],
      ),
    }),
  );
  await page.route('**/v1/me/invitations?*', (r) => r.fulfill({ json: list([]) }));
  await page.route('**/v1/team-invitations/*/accept', (r) => {
    accepted = r.request().method() === 'POST';
    return r.fulfill({ json: { role: 'editor' } });
  });
  await page.goto('/account/invitations');
  await page.getByText('Принять', { exact: true }).click();
  await expect(page.getByText('Вы в команде · Встреча')).toBeVisible();
  await expect(page.getByText('Новых приглашений нет.')).toBeVisible();
});
