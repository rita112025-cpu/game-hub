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
  await expect(page.locator('.game-card-meta')).toHaveText('尚未遊玩');
  await expect(page.locator('#game-view')).toBeHidden();
});

test('核心動作得分，返回後選單卡片顯示最佳紀錄並在重載後保留', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="placeholder"]').click();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: '得分' }).click();
  await expect(page.getByTestId('placeholder-score')).toHaveText('分數 2');
  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('.game-card-meta')).toHaveText('最佳 2 分');
  await page.reload();
  await expect(page.locator('.game-card-meta')).toHaveText('最佳 2 分');
  const stored = await page.evaluate(() => localStorage.getItem('game-hub:placeholder:best'));
  expect(stored).toBe('2');
});

test('Esc 從遊戲回選單，遊戲區清空、強調色還原', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card').first().click();
  await expect(page.getByTestId('placeholder-game')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
  const accent = await page.locator('#game-view').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--accent'));
  expect(accent).toBe('');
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
