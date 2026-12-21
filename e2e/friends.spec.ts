import { expect, test, type Page } from '@playwright/test';
import { id, mockApi, restoreSession } from './fixtures';

async function login(page: Page) {
  await page.locator('#login').fill('test_user');
  await page.locator('#password').fill('test-only');
  await page.getByRole('button', { name: 'Войти' }).click();
}

async function checkHeader(page: Page) {
  const header = page.locator('header');
  await expect(header.getByRole('link', { name: 'Аккаунт' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Друзья' })).toBeVisible();
  await expect(page.locator('a[href="/login"], a[href="/register"], #login, #register-email')).toHaveCount(0);
  await expect(page.getByText('Войти', { exact: true })).toHaveCount(0);
}

for (const width of [320, 1440]) {
  test('Кнопки гостя исчезают после входа и возвращаются после выхода, ' + width, async ({ page }) => {
    await mockApi(page, 'user');
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/clubs?query=music');
    const header = page.locator('header');
    await expect(header.getByText('Друзья')).toHaveCount(0);
    await header.getByText('Войти').click();
    await login(page);
    await expect(page).toHaveURL('/clubs?query=music');
    await checkHeader(page);
    await header.getByText('Друзья').click();
    await expect(page.locator('.account-friends')).toBeVisible();
    await expect(header.getByText('Друзья')).toHaveAttribute('aria-current', 'page');
    await page.reload();
    await checkHeader(page);
    for (const section of ['Мои записи', 'Секции', 'Мероприятия', 'Друзья', 'Аккаунт']) {
      await header.getByText(section).click();
      await checkHeader(page);
    }
    await page.locator('.account-tools').getByText('Друзья').click();
    await expect(page).toHaveURL('/account/friends');
    for (const path of ['/login', '/register', '/events/' + id]) {
      await page.goto(path);
      await checkHeader(page);
    }
    await header.getByText('Аккаунт').click();
    await page.getByText('Выйти из аккаунта').click();
    await expect(page.locator('#login')).toBeVisible();
    await page.getByRole('link', { name: 'Мероприятия' }).click();
    await expect(header.getByText('Войти')).toBeVisible();
    await expect(header.getByText('Регистрация')).toBeVisible();
    await expect(header.getByText('Друзья')).toHaveCount(0);
    await page.goto('/account/friends?tab=incoming');
    await expect(page.locator('#login')).toBeVisible();
    await login(page);
    await expect(page).toHaveURL('/account/friends?tab=incoming');
    await expect(page.locator('.friend-actions').first()).toBeVisible();
  });
}

test('Поиск, отправка и статусы заявок, переход назад, F5', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  await page.goto('/account/friends');
  const search = page.getByLabel('Найти по нику');
  await search.fill('f');
  await search.press('Enter');
  await expect(page.getByRole('alert')).toContainText('два символа');
  await search.fill(' unknown ');
  await search.press('Enter');
  await expect(page.getByText(/Никого не нашли/)).toBeVisible();
  await search.fill(' FRIEND ');
  await search.press('Enter');
  await expect(page.getByText('Уже в друзьях')).toBeVisible();
  await expect(page.getByText('Входящая заявка')).toHaveCount(2);
  const target = page.getByRole('listitem').filter({ hasText: 'friend_new' });
  await target.getByText('Добавить в друзья').click();
  await expect(target).toContainText('Заявка отправлена');
  await expect(target.getByRole('button')).toHaveCount(0);
  await page.getByText('Исходящие', { exact: true }).click();
  await expect(target).toContainText('Заявка отправлена');
  await page.goBack();
  await expect(search).toHaveValue('FRIEND');
  await page.reload();
  await expect(target).toContainText('Заявка отправлена');
  await page.getByText('Сбросить').click();
  await expect(page).toHaveURL('/account/friends');
  await expect(search).toHaveValue('');
});

test('Принятие из поиска, отклонение из входящих, актуальный список после обновления', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  await page.goto('/account/friends?query=incoming');
  await page.getByText('Принять', { exact: true }).click();
  await expect(page.locator('.account-friends')).toContainText('Уже в друзьях');
  await page.getByText('Входящие', { exact: true }).click();
  await expect(page.locator('.account-friends li')).toHaveCount(1);
  await expect(page.locator('.account-friends')).toContainText('friend_second');
  await page.getByText('Отклонить').click();
  await expect(page.getByText('Входящих заявок нет.')).toBeVisible();
  await page.getByText('Мои друзья', { exact: true }).click();
  await page.reload();
  await expect(page.locator('.account-friends')).toContainText('friend_incoming');
  await expect(page.locator('.account-friends')).not.toContainText('friend_second');
});

test('Повтор после ошибки, защита от дубля и обработка конфликта', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  let calls = 0;
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/v1/friend-requests', async route => {
    if (++calls === 1) {
      await waiting;
      return route.fulfill({ status: 503, json: {} });
    }
    return route.fulfill({ status: 409, json: { error: { code: 'already_friends' } } });
  });
  await page.goto('/account/friends?query=friend_new');
  const button = page.getByRole('button', { name: 'Добавить в друзья' });
  await button.evaluate(node => { (node as HTMLButtonElement).click(); (node as HTMLButtonElement).click(); });
  await expect(page.getByText('Сохраняем…')).toBeDisabled();
  release();
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить');
  expect(calls).toBe(1);
  await button.click();
  await expect(page.getByRole('alert')).toContainText('Данные изменились');
  expect(calls).toBe(2);
});

test('Запоздалый вход после ухода со страницы не меняет сессию', async ({ page }) => {
  await mockApi(page, 'user');
  // Возвращаем ответ даже после отмены. Транспорт мог уже получить данные с сервера.
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (!(input instanceof Request) || !input.url.endsWith('/v1/auth/login')) return original(input, init);
      await new Promise<void>(resolve => input.signal.addEventListener('abort', () => resolve(), { once: true }));
      document.documentElement.dataset.login = 'aborted';
      return Response.json({ access_token: 'late', refresh_token: 'late-refresh', expires_in: 3600 });
    };
  });
  await page.goto('/login');
  await login(page);
  await expect(page.getByText('Входим…')).toBeVisible();
  await page.getByRole('link', { name: 'Секции' }).click();
  await expect(page).toHaveURL('/clubs');
  await expect(page.locator('html')).toHaveAttribute('data-login', 'aborted');
  await expect(page.locator('.club-open')).toBeVisible();
  await expect(page.locator('header').getByText('Войти')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('tusumba.refresh_token'))).toBeNull();
});

test('При медленном восстановлении кнопка входа не мигает на карточке', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/v1/auth/refresh', async route => { await waiting; await route.fallback(); });
  await page.goto('/events/' + id);
  await expect(page.locator('.reg-panel')).toContainText('Восстанавливаем сессию');
  await expect(page.getByText('Войти', { exact: true })).toHaveCount(0);
  release();
  await checkHeader(page);
  await expect(page.locator('.reg-form')).toBeVisible();
});

test('После входа и смены формы сохраняется путь к результатам поиска', async ({ page }) => {
  await mockApi(page, 'user');
  await page.goto('/events?query=music&is_free=true');
  await page.locator('.club-open').click();
  await page.locator('.reg-panel').getByText('Войти').click();
  await page.getByRole('link', { name: 'Зарегистрироваться' }).click();
  await page.getByRole('link', { name: 'Войти' }).click();
  await login(page);
  await expect(page.locator('.reg-form')).toBeVisible();
  await page.locator('.clubs-back').click();
  await expect(page).toHaveURL('/events?query=music&is_free=true');
  await expect(page.locator('#event-query')).toHaveValue('music');
  await expect(page.locator('#event-price')).toHaveValue('free');
});

test('После выхода из модерации новый вход открывает свой профиль', async ({ page }) => {
  await mockApi(page);
  await page.goto('/login');
  await login(page);
  await page.getByRole('link', { name: 'Кабинет модератора' }).click();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await login(page);
  await expect(page).toHaveURL('/account');
  await expect(page.locator('.account-profile h1')).toBeVisible();
});

test('Перелистывание заявок и возврат при опустевшей последней странице', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  let accepted = false;
  await page.route('**/v1/friend-requests?*', route => {
    const query = new URL(route.request().url()).searchParams;
    const number = Number(query.get('page'));
    const item = { id, status: 'pending', from_user: { id, nickname: 'guest_' + number } };
    const items = number === 1 || !accepted ? [item] : [];
    return route.fulfill({ json: { page: number, size: 1, total: accepted ? 1 : 2, items } });
  });
  await page.route('**/v1/friend-requests/' + id + '/accept', route => {
    accepted = true;
    return route.fulfill({ json: { id, status: 'accepted' } });
  });
  await page.goto('/account/friends?tab=incoming');
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.locator('.account-friends')).toContainText('guest_2');
  await page.getByRole('button', { name: 'Принять' }).click();
  await expect(page).toHaveURL('/account/friends?tab=incoming');
  await expect(page.locator('.account-friends')).toContainText('guest_1');
  await expect(page.locator('.clubs-pagination')).toHaveCount(0);
});

test('Очистка поля возвращает к друзьям, повторное открытие входящих запрашивает свежие данные', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  await page.goto('/account/friends?query=friend_new');
  await expect(page.getByText('Добавить в друзья')).toBeVisible();
  await page.getByLabel('Найти по нику').clear();
  await expect(page).toHaveURL('/account/friends');
  await expect(page.locator('.account-friends')).toContainText('В друзьях с');
  await expect(page.getByLabel('Найти по нику')).toBeFocused();
  const incoming = page.getByRole('link', { name: 'Входящие' });
  await incoming.click();
  await expect(page.locator('.account-friends li')).toHaveCount(2);
  await page.route('**/v1/friend-requests?*', route =>
    route.fulfill({ json: { page: 1, total: 0, size: 12, items: [] } }));
  await incoming.click();
  await expect(page.getByText('Входящих заявок нет.')).toBeVisible();
});
