import { expect, test, type Page } from '@playwright/test';

// bingo 煙霧測試：開局 → 抽一號 → 返回選單；空白鍵；舊存檔遷移與重載保留；版面。

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const ref = (page: Page, name: string) => page.locator(`[data-testid="bingo"] [data-ref="${name}"]`);

test('開局 → 抽一號 → 返回選單', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="bingo"]').click();
  await expect(ref(page, 'lvName')).toHaveText('第 1 關：暖身賽');
  await ref(page, 'drawBtn').click();
  await expect(ref(page, 'drawnCount')).toHaveText('1');
  await expect(ref(page, 'leftCount')).toHaveText('34');
  await expect(ref(page, 'history').locator('.ball')).toHaveCount(1);

  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
});

test('空白鍵抽號', async ({ page }) => {
  await page.goto('./#/game/bingo');
  await expect(ref(page, 'drawBtn')).toBeEnabled();
  await page.keyboard.press('Space');
  await expect(ref(page, 'drawnCount')).toHaveText('1');
});

test('舊 repo 存檔遷移到新命名空間，重新載入後仍保留', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('bingo-progress-v1')) {
      localStorage.setItem('bingo-progress-v1', JSON.stringify({ v: 1, unlocked: 5, best: { 0: 3, 7: 2 } }));
    }
  });
  await page.goto('./');
  await expect(page.locator('.game-card[data-game-id="bingo"] .game-card-meta')).toHaveText('★ 5 / 72 · 第 5 / 24 關');

  await page.locator('.game-card[data-game-id="bingo"]').click();
  await expect(ref(page, 'lvName')).toHaveText('第 5 關：大十字');
  await page.reload();
  await expect(ref(page, 'lvName')).toHaveText('第 5 關：大十字');

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('game-hub:bingo:progress') ?? 'null'));
  expect(saved).toEqual({ v: 3, unlocked: 5, best: { 0: 3, 23: 2 } });
});

test('遊戲頁沒有水平捲動，返回列可見', async ({ page }) => {
  await page.goto('./#/game/bingo');
  await expect(page.getByTestId('bingo')).toBeVisible();
  const [scrollWidth, clientWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  await expect(page.getByRole('button', { name: '← 返回選單' })).toBeInViewport();
});
