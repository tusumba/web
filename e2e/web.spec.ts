import { expect, test, type Page } from '@playwright/test';
import { id, mockApi, restoreSession } from './fixtures';

const widths = [320, 360, 390, 560, 768, 851, 1024, 1440];

async function checkWidth(page: Page) {
  const clipped = await page.evaluate(() => {
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth) issues.push('document');
    for (const element of document.querySelectorAll('button,a,input,select,textarea,h1,h2,.mod-row-content')) {
      const box = element.getBoundingClientRect();
      if (!box.width) continue;
      if (box.left < -1 || box.right > innerWidth + 1) issues.push(element.outerHTML.slice(0, 110));
      if (element.matches('.mod-row-content') && box.width < 160) issues.push('narrow row');
    }
    return issues;
  });
  expect(clipped, page.url() + ' @ ' + page.viewportSize()?.width).toEqual([]);
}

for (const width of widths) {
  test('Основные экраны, ширина ' + width, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: width < 600 ? 740 : 900 });
    await mockApi(page);
    const screens = [
      ['/login', '#login'], ['/register', '#register-email'], ['/events', '.club-open'],
      ['/events/' + id, '.reg-panel a'], ['/clubs', '.club-open'], ['/clubs/' + id, '.club-events'],
      ['/account', '.account-profile h1'], ['/account/registrations', '.clubs-state h2'],
      ['/account/friends', '.account-friends'], ['/account/friends?tab=incoming', '.friend-actions'],
      ['/account/friends?tab=outgoing', '.friend-caption'], ['/account/friends?query=friend', '.friend-actions'],
      ['/events/' + id, '.reg-form'], ['/moderation/applications', '.mod-list-item'],
      ['/moderation/applications/' + id, '.mod-decision-panel'],
      ['/moderation/complaints', '.mod-list-item'], ['/moderation/complaints/' + id, '.complaint-snapshot'],
      ['/moderation/log', '.mod-list-item'], ['/moderation/log/' + id, '.log-detail-stack'],
    ];
    for (const [path, selector] of screens) {
      await test.step(path, async () => {
        if (path === '/account') await restoreSession(page);
        await page.goto(path);
        await expect(page.locator(selector).first()).toBeVisible();
        if (path === '/events' && width <= 680) await page.locator('.event-toggle').click();
        if (selector === '.club-events') {
          await expect(page.locator('.club-events a')).toHaveCount(1);
          await expect(page.locator('.club-events a')).toHaveText('Встреча секции');
        }
        if (path === '/account') {
          await expect(page.locator('.account-tools a[href="/account/friends"]')).toBeVisible();
        }
        if (selector === '.complaint-snapshot') await page.getByText('Подтвердить жалобу').click();
        await checkWidth(page);
      });
    }
    expect(errors).toEqual([]);
  });
}

test('Вход из карточки, анонимная запись, F5 и выход', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await mockApi(page, 'user');
  await page.goto('/events/' + id);
  await page.locator('.reg-panel').getByText('Войти').click();
  await page.locator('#login').fill('test_user');
  await page.locator('#password').fill('test-only');
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.locator('.reg-form')).toBeVisible();
  await expect(page.getByText('Войти', { exact: true })).toHaveCount(0);
  await page.locator('.reg-label select').selectOption('anonymous');
  await page.getByText('Записаться', { exact: true }).click();
  await expect(page.locator('.reg-current')).toContainText('Анонимно');
  await page.locator('.reg-link').click();
  await expect(page.locator('.reg-card h2')).toBeVisible();
  await page.reload();
  await expect(page.locator('.reg-tags')).toContainText('Анонимно');
  await expect(page.locator('header a[href="/login"]')).toHaveCount(0);
  await expect(page.locator('header a[href^="/moderation"]')).toHaveCount(0);
  await checkWidth(page);
  await page.locator('.reg-card a').click();
  await page.getByText('Отменить запись', { exact: true }).click();
  await page.getByText('Да, отменить').click();
  await expect(page.getByText('Записаться', { exact: true })).toBeVisible();
  await page.locator('.clubs-user a').click();
  await expect(page.locator('.account-profile h1')).toHaveText('test_user');
  await page.getByText('Выйти из аккаунта').click();
  await expect(page.locator('#login')).toBeVisible();
  await page.goto('/events');
  await expect(page.locator('header a[href="/login"]')).toBeVisible();
});

test('Отказ в доступе у пользователя без роли модератора', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/moderation/log');
  await expect(page.getByText('Только для модераторов')).toBeVisible();
  await checkWidth(page);
});

test('Ошибки регистрации, повтор пароля и переход в профиль', async ({ page }) => {
  await mockApi(page, 'user');
  await page.goto('/register');
  await page.locator('#register-email').fill('test@example.test');
  await page.locator('#register-nickname').fill('test_user');
  await page.locator('#register-password').fill('test-only');
  await page.locator('#register-confirm').fill('mismatch');
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('alert')).toHaveText('Пароли не совпадают.');
  await page.locator('#register-confirm').fill('test-only');
  await page.locator('button[type=submit]').click();
  await expect(page.locator('.account-profile h1')).toHaveText('test_user');
  await expect(page.locator('header a[href="/login"]')).toHaveCount(0);
});

test('Друзья не блокируют профиль при сбое API, повтор и пустой список', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  let failed = false;
  await page.route('**/v1/me/friends?*', route => {
    if (failed) return route.fulfill({ json: { total: 0, page: 1, size: 12, items: [] } });
    failed = true;
    return route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/account');
  await expect(page.locator('.account-profile h1')).toHaveText('test_user');
  await page.locator('.account-tools').getByRole('link', { name: 'Друзья' }).click();
  await expect(page.getByRole('alert')).toContainText('Не удалось загрузить друзей');
  await page.getByText('Повторить').click();
  await expect(page.getByText('В списке пока нет друзей.')).toBeVisible();
  await page.getByRole('link', { name: 'Аккаунт' }).click();
  await expect(page.locator('.account-profile h1')).toHaveText('test_user');
});

test('Поиск и фильтры на телефоне сохраняются при переходе в карточку', async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/events');
  await page.locator('#event-query').fill('Мастерская');
  await page.locator('.event-toggle').click();
  await page.locator('#event-price').selectOption('free');
  await page.locator('.event-statuses input').nth(1).check();
  await page.locator('.event-statuses input').nth(2).check();
  const response = page.waitForResponse(r => r.url().includes('/v1/events?query='));
  await page.getByText('Найти мероприятия').click();
  const params = new URL((await response).url()).searchParams;
  expect(params.get('query')).toBe('Мастерская');
  expect(params.get('is_free')).toBe('true');
  expect(params.getAll('status')).toEqual(['confirmed', 'held']);
  await page.locator('.club-open').click();
  await expect(page.locator('.club-detail-hero')).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.locator('.clubs-back').click();
  await expect(page.locator('#event-query')).toHaveValue('Мастерская');
  await page.getByText('Очистить поиск').click();
  await expect(page.locator('#event-query')).toHaveValue('');
  await expect(page.locator('#event-price')).toHaveValue('free');
  await page.getByText('Сбросить всё').click();
  await expect(page).toHaveURL('/events');
});

test('Диалог отказа доступен при малой высоте и закрывается по Escape', async ({ page }) => {
  await mockApi(page);
  await restoreSession(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/moderation/applications/' + id);
  const reject = page.getByRole('button', { name: 'Отклонить заявку' });
  await reject.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('textarea')).toBeFocused();
  await expect(dialog.getByRole('button', { name: /Отклонить/ })).toBeDisabled();
  await dialog.locator('textarea').fill('Уточните место проведения');
  const submit = dialog.getByRole('button', { name: /Отклонить/ });
  await expect(submit).toBeEnabled();
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport({ ratio: 0.99 });
  await expect(dialog).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

for (const [button, message] of [['Подтвердить жалобу', 'Жалоба подтверждена'], ['Отклонить жалобу', 'Жалоба отклонена']]) {
  test(button + ' и обновить очередь', async ({ page }) => {
    await mockApi(page);
    await restoreSession(page);
    await page.goto('/moderation/complaints');
    await page.locator('.mod-list-item').click();
    await expect(page.getByText('Исходный текст')).toBeVisible();
    await page.getByText(button).click();
    await page.getByText('Сохранить решение').click();
    await expect(page.locator('.mod-notice')).toContainText(message);
    await expect(page.getByText('Жалоб не найдено')).toBeVisible();
  });
}

test('При ошибке выхода локальная сессия всё равно завершается', async ({ page }) => {
  await mockApi(page, 'user');
  await page.route('**/v1/auth/logout', route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/login');
  await page.locator('#login').fill('test_user');
  await page.locator('#password').fill('test-only');
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.getByText('Выйти из аккаунта').click();
  await expect(page.getByRole('alert')).toContainText('Сервер не подтвердил');
  expect(await page.evaluate(() => sessionStorage.getItem('tusumba.refresh_token'))).toBeNull();
});

test('Истёкшая сессия возвращает к форме входа без старого профиля', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  await page.route('**/v1/me', route => route.fulfill({ status: 401, json: { error: { code: 'invalid_token' } } }));
  await page.goto('/account');
  await expect(page.locator('#login')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('tusumba.refresh_token'))).toBeNull();
});
