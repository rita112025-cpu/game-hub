import { expect, test } from '@playwright/test';

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test('首頁渲染選單與遊戲卡', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: '遊戲合集' })).toBeVisible();
  await expect(page.locator('.game-card')).toHaveCount(1);
  await expect(page.locator('#game-view')).toBeHidden();
});

test('點卡進遊戲頁，瀏覽器返回鍵回選單', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="placeholder"]').click();
  await expect(page).toHaveURL(/#\/game\/placeholder$/);
  await expect(page.locator('#game-title')).toHaveText('示範遊戲');
  await expect(page.getByTestId('placeholder-game')).toBeVisible();

  await page.goBack();
  await expect(page).not.toHaveURL(/#\/game\//);
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-view')).toBeHidden();
  await expect(page.locator('#game-host')).toBeEmpty();
});

test('遊戲內「返回選單」按鈕回選單並清空遊戲區', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card').first().click();
  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
});

test('hash 直連遊戲頁可進入，按返回選單回首頁', async ({ page }) => {
  await page.goto('./#/game/placeholder');
  await expect(page.getByTestId('placeholder-game')).toBeVisible();
  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
});

test('不存在的遊戲 id 導回選單', async ({ page }) => {
  await page.goto('./#/game/not-a-game');
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('#menu')).toBeVisible();
});

test('沒有水平捲動', async ({ page }) => {
  await page.goto('./');
  const [scrollWidth, clientWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});
