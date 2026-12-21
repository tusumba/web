import { expect, test } from '@playwright/test';
import { mockApi, restoreSession } from './fixtures';

test('Профиль сохраняет переходы и две равные кнопки при длинных данных', async ({ page }) => {
  await mockApi(page, 'user');
  await restoreSession(page);
  const nickname = 'Я' + 'ков'.repeat(10);
  const email = 'user' + 'a'.repeat(60) + '@example.org';
  await page.route('**/v1/me', route => route.fulfill({ json: { nickname, email, global_role: 'user' } }));
  await page.goto('/account');
  const account = page.locator('.account-profile');
  await expect(account.getByRole('heading', { name: nickname })).toBeVisible();
  await expect(account.getByText(email)).toBeVisible();
  await expect(account.locator('a[href^="/moderation"]')).toHaveCount(0);
  for (const [label, path] of [
    ['Друзья', '/account/friends'], ['Мои билеты', '/account/tickets'],
    ['Мои записи', '/account/registrations'], ['Мои заявки', '/account/applications'],
    ['Предложить мероприятие', '/events/new'],
  ]) {
    await expect(account.getByRole('link', { name: label })).toHaveAttribute('href', path);
  }
  for (const width of [320, 360, 390, 560, 768, 800, 801, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const [tickets, records] = await page.locator('.pf-tile').evaluateAll(nodes =>
      nodes.map(n => { const { width, top } = n.getBoundingClientRect(); return { width, top }; }));
    expect(tickets.top).toEqual(records.top);
    expect(Math.abs(tickets.width - records.width)).toBeLessThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await account.evaluate(node => [...node.querySelectorAll('a,button,h1,p')].every(e =>
      e.scrollWidth <= e.clientWidth + 1))).toBe(true);
  }
});

test('После ошибки загрузки профиля модератор может повторить запрос и перейти к заявкам', async ({ page }) => {
  await mockApi(page, 'moderator');
  await restoreSession(page);
  let failed = true;
  await page.route('**/v1/me', route => failed ? route.fulfill({ status: 503, json: {} }) : route.fallback());
  await page.goto('/account');
  await expect(page.getByText('Не удалось загрузить профиль')).toBeVisible();
  failed = false;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByText('Модератор', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Кабинет модератора' }).click();
  await expect(page).toHaveURL('/moderation/applications');
});
