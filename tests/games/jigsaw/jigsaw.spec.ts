import { expect, test, type Page } from '@playwright/test';
import { arrangeSlots, computeLayout } from '../../../src/games/jigsaw/engine/layout';

// jigsaw 煙霧測試：選 12 片 → 整理碎片 → 逐片拖回正確位置 → 完成 → 返回選單看紀錄；舊紀錄遷移；版面。
// 整理後的順序只和碎片位置有關（邊框片優先，再依列、欄），所以可用引擎的排版函式算出每片座標。

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const ref = (page: Page, name: string) => page.locator(`[data-testid="jigsaw"] [data-ref="${name}"]`);

/** 整理後的順序（4×3）。 */
const ORDER_4X3: Array<[number, number]> = [
  [0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [1, 1], [2, 1],
];

async function solve12(page: Page): Promise<void> {
  await page.getByRole('button', { name: '12 片（4×3）' }).click();
  await expect(ref(page, 'prog')).toHaveText('0 / 12');
  await ref(page, 'btnArrange').click();
  // 桌面底部對齊視窗底部，避免被固定在上方的返回列蓋住
  await ref(page, 'table').evaluate((el) => el.scrollIntoView({ block: 'end' }));
  const box = await ref(page, 'table').boundingBox();
  if (!box) throw new Error('找不到拼圖桌面');
  const L = computeLayout(box.width, box.height, 4, 3);
  const slots = arrangeSlots(ORDER_4X3.length, L);
  for (const [i, [c, r]] of ORDER_4X3.entries()) {
    await page.mouse.move(box.x + slots[i].x + L.s / 2, box.y + slots[i].y + L.s / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + L.bx + c * L.s + L.s / 2, box.y + L.by + r * L.s + L.s / 2, { steps: 3 });
    await page.mouse.up();
    await expect(ref(page, 'prog')).toHaveText(`${i + 1} / 12`);
  }
}

test('拼完 12 片 → 完成畫面 → 返回選單顯示紀錄', async ({ page }) => {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="jigsaw"]').click();
  await expect(page.locator('#game-title')).toHaveText('拼圖桌');
  await expect(ref(page, 'prog')).toHaveText('0 / 24');
  await page.waitForTimeout(200);

  await solve12(page);
  await expect(ref(page, 'done')).toBeVisible();
  await expect(ref(page, 'doneText')).toContainText('12 片，用時');
  await expect(ref(page, 'doneText')).toContainText('這是這個難度的新紀錄。');
  const saved = await page.evaluate(() => localStorage.getItem('game-hub:jigsaw:best-4x3'));
  expect(Number(saved)).toBeGreaterThan(0);

  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
  await expect(page.locator('.game-card[data-game-id="jigsaw"] .game-card-meta')).toHaveText(/^最佳 \d+ 秒（12 片）$/);
});

test('舊 repo 紀錄遷移到新命名空間，重新載入後仍保留', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('jigsaw-best-6x4')) {
      localStorage.setItem('jigsaw-best-4x3', '30000');
      localStorage.setItem('jigsaw-best-6x4', '125000');
    }
  });
  await page.goto('./');
  await expect(page.locator('.game-card[data-game-id="jigsaw"] .game-card-meta')).toHaveText('最佳 125 秒（24 片）');
  await page.locator('.game-card[data-game-id="jigsaw"]').click();
  await expect(ref(page, 'best')).toHaveText('02:05');
  await page.reload();
  await expect(ref(page, 'best')).toHaveText('02:05');
  const saved = await page.evaluate(() => [
    localStorage.getItem('game-hub:jigsaw:best-4x3'),
    localStorage.getItem('game-hub:jigsaw:best-6x4'),
  ]);
  expect(saved).toEqual(['30000', '125000']);
});

test('遊戲頁沒有水平捲動，返回列與工具列可見', async ({ page }) => {
  await page.goto('./#/game/jigsaw');
  await expect(page.getByTestId('jigsaw')).toBeVisible();
  const [scrollWidth, clientWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  await expect(page.getByRole('button', { name: '← 返回選單' })).toBeInViewport();
  await expect(ref(page, 'btnNew')).toBeVisible();
  const canvas = await ref(page, 'cv').evaluate((el) => [(el as HTMLCanvasElement).width, (el as HTMLCanvasElement).height]);
  expect(canvas[0]).toBeGreaterThan(100);
  expect(canvas[1]).toBeGreaterThan(100);
});
