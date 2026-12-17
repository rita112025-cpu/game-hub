import { expect, test, type Page } from '@playwright/test';

// echo 煙霧測試：開局 → 脈衝 → 返回選單；滑動移動；舊存檔遷移與重載保留；滿版版面。

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const ref = (page: Page, name: string) => page.locator(`[data-testid="echo"] [data-ref="${name}"]`);

test('開局 → 空白鍵脈衝 → 返回選單', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="echo"]').click();
  await expect(page.locator('#game-title')).toHaveText('回聲迷宮');
  await expect(ref(page, 'lvl')).toHaveText('第 1 關');
  await expect(ref(page, 'pulses')).toHaveText('脈衝 17/17');
  await page.keyboard.press('Space');
  await expect(ref(page, 'pulses')).toHaveText('脈衝 16/17');

  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
});

test('「脈衝」按鈕與往上滑撞牆各扣一次脈衝', async ({ page }) => {
  await page.goto('./#/game/echo');
  await ref(page, 'pulseBtn').click();
  await expect(ref(page, 'pulses')).toHaveText('脈衝 16/17');

  // 第 1 關起點上方是外牆：往上滑會撞牆
  const box = await ref(page, 'stage').boundingBox();
  if (!box) throw new Error('找不到遊戲區');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 60, { steps: 4 });
  await page.mouse.up();
  await expect(ref(page, 'pulses')).toHaveText('脈衝 15/17');
});

test('舊 repo 存檔遷移到新命名空間，重新載入後仍保留', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('echoMaze.v1')) {
      localStorage.setItem('echoMaze.v1', JSON.stringify({ unlocked: 6, best: { 1: 3, 2: 2, 5: 1 } }));
    }
  });
  await page.goto('./');
  await expect(page.locator('.game-card[data-game-id="echo"] .game-card-meta')).toHaveText('★ 6 · 已到第 6 關');

  await page.locator('.game-card[data-game-id="echo"]').click();
  await expect(ref(page, 'lvl')).toHaveText('第 6 關');
  await page.reload();
  await expect(ref(page, 'lvl')).toHaveText('第 6 關');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('game-hub:echo:progress') ?? 'null'));
  expect(saved).toEqual({ unlocked: 6, best: { 1: 3, 2: 2, 5: 1 } });
});

test('滿版不捲動：返回列、迷宮與脈衝按鈕都在畫面內', async ({ page }) => {
  await page.goto('./#/game/echo');
  await expect(page.getByTestId('echo')).toBeVisible();
  const size = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    sh: document.documentElement.scrollHeight,
    ch: document.documentElement.clientHeight,
  }));
  expect(size.sw).toBeLessThanOrEqual(size.cw);
  expect(size.sh).toBeLessThanOrEqual(size.ch);
  await expect(page.getByRole('button', { name: '← 返回選單' })).toBeInViewport();
  await expect(ref(page, 'pulseBtn')).toBeInViewport({ ratio: 1 });
  const canvas = await ref(page, 'cv').evaluate((el) => [(el as HTMLCanvasElement).width, (el as HTMLCanvasElement).height]);
  expect(canvas[0]).toBeGreaterThan(100);
  expect(canvas[1]).toBeGreaterThan(100);
});
