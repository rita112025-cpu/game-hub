import { expect, test, type Page } from '@playwright/test';

// whack-a-mole 煙霧測試：固定亂數（一律 0.5 → 第 5 個洞、普通地鼠）與時鐘，
// 開一局 → 點擊打中 → 數字鍵打中 → 30 秒到看新紀錄 → 返回選單看最高分；舊紀錄遷移；版面。

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
  await page.clock.install();
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const ref = (page: Page, name: string) => page.locator(`[data-testid="whack-a-mole"] [data-ref="${name}"]`);
const hole = (page: Page, n: number) => page.locator('[data-testid="whack-a-mole"] .hole').nth(n - 1);

async function openGame(page: Page): Promise<void> {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="whack-a-mole"]').click();
  await expect(page.locator('#game-title')).toHaveText('菜園打地鼠');
  await expect(ref(page, 'ovTitle')).toHaveText('準備好了嗎？');
}

test('開一局：點擊與數字鍵打中 → 30 秒到 → 新紀錄 → 返回選單顯示最高分', async ({ page }) => {
  await openGame(page);
  await ref(page, 'startBtn').click();
  await expect(ref(page, 'overlay')).toBeHidden();

  await page.clock.runFor(400);
  await expect(hole(page, 5)).toHaveClass('hole up');
  await hole(page, 5).click();
  await expect(ref(page, 'score')).toHaveText('10');
  await expect(hole(page, 5).locator('.pop')).toHaveText('+10');

  // 打中後 180 ms 洞空出來；下一隻在 820 − p·480 + 0.5·200 ≈ 918 ms 後冒出
  await page.clock.runFor(920);
  await expect(hole(page, 5)).toHaveClass('hole up');
  await page.keyboard.press('5');
  await expect(ref(page, 'score')).toHaveText('20');

  await page.clock.runFor(30000);
  await expect(ref(page, 'overlay')).toBeVisible();
  await expect(ref(page, 'ovTitle')).toHaveText('新紀錄！');
  await expect(ref(page, 'ovScore')).toHaveText('20');
  await expect(ref(page, 'startBtn')).toHaveText('再玩一次');
  expect(await page.evaluate(() => localStorage.getItem('game-hub:whack-a-mole:best'))).toBe('20');

  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
  await expect(page.locator('.game-card[data-game-id="whack-a-mole"]')).toContainText('最佳 20 分');
});

test('舊紀錄 wam-best 遷移到新命名空間，重載後仍在', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('wam-best', '120');
      localStorage.setItem('wam-muted', '1');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('./');
  await expect(page.locator('.game-card[data-game-id="whack-a-mole"]')).toContainText('最佳 120 分');
  await page.locator('.game-card[data-game-id="whack-a-mole"]').click();
  await expect(ref(page, 'best')).toHaveText('120');
  await expect(ref(page, 'muteBtn')).toHaveText('音效：關');
  expect(await page.evaluate(() => localStorage.getItem('game-hub:whack-a-mole:best'))).toBe('120');

  await page.reload();
  await expect(ref(page, 'best')).toHaveText('120');
});

test('版面：9 個洞在視窗內、不需要橫向捲動，開始畫面不被返回列蓋住', async ({ page }) => {
  await openGame(page);
  const vw = page.viewportSize()?.width ?? 0;
  for (let n = 1; n <= 9; n++) {
    const box = await hole(page, n).boundingBox();
    expect(box).not.toBeNull();
    expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= vw + 0.5).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const bar = await page.locator('.game-bar').boundingBox();
  const card = await page.locator('[data-testid="whack-a-mole"] .card').boundingBox();
  expect((card?.y ?? 0) >= (bar?.y ?? 0) + (bar?.height ?? 0)).toBe(true);
  await expect(page.getByRole('button', { name: '← 返回選單' })).toBeVisible();
});
