import { expect, test } from '@playwright/test';

// 殼層煙霧測試：選單、路由、返回、直連、未知 id、版面。遊戲本身的操作見 tests/games/<id>/。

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
  await expect(page.locator('.game-card[data-game-id="bingo"]')).toBeVisible();
  await expect(page.locator('.game-card[data-game-id="bingo"] .game-card-meta')).toHaveText('尚未遊玩');
  await expect(page.locator('#game-view')).toBeHidden();
});

test('點卡進遊戲頁，瀏覽器返回鍵回選單', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="bingo"]').click();
  await expect(page).toHaveURL(/#\/game\/bingo$/);
  await expect(page.locator('#game-title')).toHaveText('賓果');
  await expect(page.getByTestId('bingo')).toBeVisible();

  await page.goBack();
  await expect(page).not.toHaveURL(/#\/game\//);
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-view')).toBeHidden();
  await expect(page.locator('#game-host')).toBeEmpty();
});

test('「返回選單」按鈕回選單，遊戲區清空、強調色還原', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card').first().click();
  await expect(page.locator('#game-view')).toBeVisible();
  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
  const accent = await page.locator('#game-view').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--accent'));
  expect(accent).toBe('');
});

test('hash 直連遊戲頁可進入，按返回選單回首頁', async ({ page }) => {
  await page.goto('./#/game/bingo');
  await expect(page.getByTestId('bingo')).toBeVisible();
  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
});

test('不存在的遊戲 id 導回選單', async ({ page }) => {
  await page.goto('./#/game/not-a-game');
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('#menu')).toBeVisible();
});

test('選單沒有水平捲動', async ({ page }) => {
  await page.goto('./');
  const [scrollWidth, clientWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});
