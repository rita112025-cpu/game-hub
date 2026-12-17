import { expect, test, type Page } from '@playwright/test';

// marbles 煙霧測試：固定種子的亂數（mulberry32）與假時鐘。
// 不用常數亂數：碰撞的隨機偏移與卡住偵測都靠亂數，常數會讓彈珠可能一直卡在同一根釘子上。
// 開一局 → 拉桿蓄力發射 → 得分 → 中途返回選單（照原碼不存分）；打完一局看新紀錄；舊紀錄遷移；版面。

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    let a = 12345;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await page.clock.install();
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const ref = (page: Page, name: string) => page.locator(`[data-testid="marbles"] [data-ref="${name}"]`);

async function openGame(page: Page): Promise<void> {
  await page.goto('./');
  await page.locator('.game-card[data-game-id="marbles"]').click();
  await expect(page.locator('#game-title')).toHaveText('夜市彈珠台');
  await expect(ref(page, 'ovTitle')).toHaveText('十顆彈珠，賭一晚手氣');
}

/** 按住拉桿 1.2 秒（蓄滿）後放開，再讓彈珠跑 ms 毫秒。 */
async function shoot(page: Page, ms: number): Promise<void> {
  await ref(page, 'pull').scrollIntoViewIfNeeded();
  const box = await ref(page, 'pull').boundingBox();
  if (!box) throw new Error('找不到拉桿');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.runFor(1200);
  await page.mouse.up();
  await page.clock.runFor(ms);
}

test('開一局：拉桿發射得分 → 中途返回選單不存分', async ({ page }) => {
  await openGame(page);
  await ref(page, 'startBtn').click();
  await expect(ref(page, 'overlay')).toBeHidden();
  await expect(ref(page, 'left')).toHaveText('9');

  await shoot(page, 0);
  // 彈珠離開發射道就裝填下一顆；落點隨幀時機不同，逐秒等到得分（最多 30 秒）
  await page.clock.runFor(2000);
  await expect(ref(page, 'left')).not.toHaveText('9');
  for (let i = 0; i < 30 && (await ref(page, 'score').textContent()) === '0'; i++) await page.clock.runFor(1000);
  expect(Number(await ref(page, 'score').textContent())).toBeGreaterThan(0);

  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
  await expect(page.locator('.game-card[data-game-id="marbles"]')).toContainText('尚未遊玩');
  expect(await page.evaluate(() => localStorage.getItem('game-hub:marbles:best'))).toBeNull();
});

test('空白鍵開局與發射，打完一局 → 新紀錄 → 選單顯示最高分', async ({ page }) => {
  test.setTimeout(120_000);
  await openGame(page);
  await page.keyboard.press('Space');
  await expect(ref(page, 'overlay')).toBeHidden();
  for (let i = 0; i < 40 && (await ref(page, 'overlay').isHidden()); i++) {
    await page.keyboard.down('Space');
    await page.clock.runFor(1200);
    await page.keyboard.up('Space');
    await page.clock.runFor(4000);
  }
  await expect(ref(page, 'overlay')).toBeVisible();
  await expect(ref(page, 'ovTitle')).toHaveText('新紀錄！');
  await expect(ref(page, 'ovText')).toContainText('10 顆彈珠打完了。');
  const score = (await ref(page, 'ovScore').textContent()) ?? '';
  expect(Number(score)).toBeGreaterThan(0);
  expect(await page.evaluate(() => localStorage.getItem('game-hub:marbles:best'))).toBe(score);

  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('.game-card[data-game-id="marbles"]')).toContainText(`最佳 ${score} 分`);
});

test('舊紀錄 marble-best 遷移到新命名空間，重載後仍在', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('marble-best', '3200');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('./');
  await expect(page.locator('.game-card[data-game-id="marbles"]')).toContainText('最佳 3200 分');
  await page.locator('.game-card[data-game-id="marbles"]').click();
  await expect(ref(page, 'best')).toHaveText('3200');
  expect(await page.evaluate(() => localStorage.getItem('game-hub:marbles:best'))).toBe('3200');
  await page.reload();
  await expect(ref(page, 'best')).toHaveText('3200');
});

test('版面：機台與拉桿落在一屏內、不被返回列蓋住；桌機為左側欄＋機台', async ({ page }) => {
  await openGame(page);
  const vp = page.viewportSize();
  if (!vp) throw new Error('沒有 viewport');
  const bar = await page.locator('.game-bar').boundingBox();
  const board = await ref(page, 'cv').boundingBox();
  const pull = await ref(page, 'pull').boundingBox();
  if (!bar || !board || !pull) throw new Error('找不到版面元素');
  expect(board.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect(board.x).toBeGreaterThanOrEqual(0);
  expect(board.x + board.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(board.y + board.height).toBeLessThanOrEqual(vp.height + 0.5);
  expect(pull.y + pull.height).toBeLessThanOrEqual(vp.height + 0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (vp.width >= 1000) {
    const side = await page.locator('[data-testid="marbles"] .side').boundingBox();
    expect((side?.x ?? 0) + (side?.width ?? 0)).toBeLessThanOrEqual(board.x);
  }
});
