import { test, expect } from '@playwright/test';
import { id, mockApi } from './fixtures';

test('Фото приоритетнее иллюстрации, ошибка загрузки не сдвигает карточку', async ({page}) => {
  await mockApi(page);
  const items = ['Концерт', 'Хакатон', 'Зимняя смена'].map((title, i) => ({
    title, id: id.replace(/^./, String(i + 1)), date: '2099-01-01', is_free: true,
    place_address: 'НГУ', status: 'confirmed', photo_url: ['/photo.svg', '/missing.jpg', null][i],
  }));
  await page.route('**/v1/events?*', r => r.fulfill({ json: { items, total: 3, size: 12, page: 1 } }));
  await page.route('**/photo.svg', r => r.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"/>',
  }));
  await page.route('**/missing.jpg', r => r.fulfill({ status:404 }));
  await page.goto('/events');
  const covers = page.locator('.event-poster img');
  await expect(covers).toHaveCount(3);
  await expect(covers.first()).toHaveAttribute('src', /photo\.svg$/);
  await expect(page.locator('.event-poster .club-poster')).toHaveCount(2);
  await covers.evaluateAll(nodes => Promise.all(nodes.map(el => (el as HTMLImageElement).decode())));
  const sizes = await covers.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().height));
  expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThan(1);
  expect(await covers.nth(1).getAttribute('src')).not.toBe(await covers.nth(2).getAttribute('src'));
});

test('На компьютере фильтры можно открыть с клавиатуры, применить и сбросить', async ({page}) => {
  await mockApi(page);
  await page.goto('/events');
  const toggle = page.locator('.event-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.press('Enter');
  await page.locator('#event-price').selectOption('paid');
  await page.locator('#event-query').fill('НГУ');
  await page.getByRole('button', {name:'Применить фильтры'}).click();
  await expect(page).toHaveURL(/is_free=false/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', {name:'Сбросить всё'}).click();
  await expect(page).toHaveURL('/events');
  await expect(page.locator('#event-price')).toHaveValue('');
});

test('Нажатие на обложку открывает карточку и сохраняет обратный путь', async ({page}) => {
  await mockApi(page);
  await page.goto('/events?query=test');
  const box = await page.locator('.event-poster').boundingBox();
  if (!box) throw new Error('Обложка не найдена');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL('/events/' + id);
  await page.locator('.clubs-back').click();
  await expect(page).toHaveURL('/events?query=test');
});
