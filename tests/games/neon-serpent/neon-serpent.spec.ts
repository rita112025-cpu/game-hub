import { expect, test, type Page } from '@playwright/test';

// neon-serpent 煙霧測試。Math.random 固定為 0：第 1 關蘋果在 (0,0)，蛇從 (10,10) 朝右，約 1.6 秒後撞右牆。
// 開一局 → 轉向 → 撞牆失去一條命 → 再試 → 返回選單；舊存檔遷移；版面；離開後 hub 與其他遊戲的樣式不受 Tailwind 影響。

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.clock.install();
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const game = (page: Page) => page.locator('[data-testid="neon-serpent"]');
const card = (page: Page) => page.locator('.game-card[data-game-id="neon-serpent"]');
const board = (page: Page) => game(page).locator('[style*="aspect-ratio"]').first();

async function openGame(page: Page): Promise<void> {
  await page.goto('./');
  await card(page).click();
  await expect(page.locator('#game-title')).toHaveText('貪吃蛇');
  await expect(game(page).getByRole('button', { name: '▶ 開始' })).toBeVisible();
}

/** 觸控裝置點虛擬方向鍵，桌機按方向鍵。 */
async function turn(page: Page, dir: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT', hasTouch: boolean): Promise<void> {
  if (hasTouch) await game(page).getByRole('button', { name: dir, exact: true }).tap();
  else await page.keyboard.press(`Arrow${dir[0]}${dir.slice(1).toLowerCase()}`);
}

test('開一局：轉向、撞牆失去一條命、再試一次，返回選單', async ({ page }, info) => {
  const hasTouch = Boolean(info.project.use.hasTouch);
  await openGame(page);
  await game(page).getByRole('button', { name: '▶ 開始' }).click();
  await expect(game(page).getByRole('button', { name: '⏸ 暫停' })).toBeVisible();
  await expect(game(page)).toContainText('❤❤❤');

  await turn(page, 'UP', hasTouch);
  await page.clock.runFor(3000);
  await expect(game(page).getByRole('button', { name: '↻ 再試一次' })).toBeVisible();
  await expect(game(page)).not.toContainText('❤❤❤');
  await expect(game(page)).toContainText('❤❤');

  await game(page).getByRole('button', { name: '↻ 再試一次' }).click();
  await expect(game(page).getByRole('button', { name: '⏸ 暫停' })).toBeVisible();

  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game-host')).toBeEmpty();
  // 0 分不寫最高分、沒過關不寫解鎖（照原碼）
  await expect(card(page)).toContainText('尚未遊玩');
});

test('暫停：計時停止，繼續後照常進行', async ({ page }) => {
  await openGame(page);
  await page.keyboard.press('Space');
  await expect(game(page).getByRole('button', { name: '⏸ 暫停' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(game(page).getByRole('button', { name: '▶ 繼續' })).toBeVisible();
  await page.clock.runFor(5000);
  await expect(game(page).getByRole('button', { name: '↻ 再試一次' })).toBeHidden();
  await game(page).getByRole('button', { name: '▶ 繼續' }).click();
  await page.clock.runFor(3000);
  await expect(game(page).getByRole('button', { name: '↻ 再試一次' })).toBeVisible();
});

test('舊存檔 6 個 key 遷移到新命名空間，重載後仍在', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('snake-high-score', '380');
      localStorage.setItem('neon-serpent-unlocked-level', '5');
      localStorage.setItem('neon-serpent-difficulty', 'hard');
      localStorage.setItem('neon-serpent-sound-enabled', '0');
      localStorage.setItem('neon-serpent-sound-volume', '0.4');
      localStorage.setItem('neon-serpent-music-enabled', '0');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('./');
  await expect(card(page)).toContainText('第 6 / 8 關 · 最佳 380 分');
  await card(page).click();
  await expect(game(page)).toContainText('380');
  await expect(game(page).locator('button[title="尚未解鎖"]')).toHaveCount(2);
  const migrated = await page.evaluate(() =>
    ['high-score', 'unlocked-level', 'difficulty', 'sound-enabled', 'sound-volume', 'music-enabled'].map((k) => localStorage.getItem(`game-hub:neon-serpent:${k}`)),
  );
  expect(migrated).toEqual(['380', '5', 'hard', '0', '0.4', '0']);
  await page.reload();
  await expect(game(page)).toContainText('380');
  await expect(game(page).locator('input[type="range"]')).toHaveValue('0.4');
});

test('版面：棋盤完整落在返回列下方、視窗內，沒有水平捲動；觸控尺寸有虛擬方向鍵', async ({ page }, info) => {
  await openGame(page);
  const vp = page.viewportSize();
  if (!vp) throw new Error('沒有 viewport');
  const bar = await page.locator('.game-bar').boundingBox();
  const box = await board(page).boundingBox();
  if (!bar || !box) throw new Error('找不到版面元素');
  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 0.5);
  expect(Math.abs(box.width - box.height)).toBeLessThan(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const dpad = game(page).getByRole('button', { name: 'UP', exact: true });
  if (info.project.use.hasTouch) await expect(dpad).toBeVisible();
  else await expect(dpad).toBeHidden();
});

/** 選單與其他遊戲幾個代表元素的計算樣式。 */
async function hubStyles(page: Page): Promise<string> {
  return page.evaluate(() => {
    const pick = (sel: string): string => {
      const el = document.querySelector(sel);
      if (!el) return `${sel}: 無`;
      const cs = getComputedStyle(el);
      return `${sel}: ${['display', 'margin', 'padding', 'font-family', 'font-size', 'font-weight', 'line-height', 'border-top-width', 'border-top-style', 'list-style-type', 'box-sizing'].map((p) => cs.getPropertyValue(p)).join(' | ')}`;
    };
    return ['body', 'h1', '.menu-sub', '.game-list', '.game-card', '.game-card-meta', '.back-btn', '.game-title'].map(pick).join('\n');
  });
}

/** 打地鼠掛好後，前 12 個按鈕與標題的計算樣式。 */
async function gameStyles(page: Page): Promise<string> {
  await expect(page.locator('#game-host .wam-root button').first()).toBeVisible();
  return page.locator('#game-host').evaluate((host) =>
    [...host.querySelectorAll('button, h1, h2, p')].slice(0, 12).map((el) => {
      const cs = getComputedStyle(el);
      return [cs.margin, cs.padding, cs.fontSize, cs.fontWeight, cs.borderTopWidth, cs.lineHeight].join(' ');
    }).join('\n'),
  );
}

test('離開 neon-serpent 後，選單與其他遊戲的樣式不受 Tailwind 影響', async ({ page }) => {
  await page.goto('./');
  const menuBefore = await hubStyles(page);
  await page.locator('.game-card[data-game-id="whack-a-mole"]').click();
  const otherBefore = await gameStyles(page);
  await page.getByRole('button', { name: '← 返回選單' }).click();

  await card(page).click();
  await expect(game(page)).toBeVisible();
  await page.getByRole('button', { name: '← 返回選單' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  expect(await hubStyles(page)).toBe(menuBefore);

  await page.locator('.game-card[data-game-id="whack-a-mole"]').click();
  const otherAfter = await gameStyles(page);
  expect(otherAfter).toBe(otherBefore);
});
