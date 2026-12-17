import { describe, expect, it } from 'vitest';
import { defaultSave, loadSave, recordWin, totalStars } from '../../../src/games/echo/engine/save';

describe('讀檔（檢查規則同原碼）', () => {
  it('沒有存檔：從第 1 關開始', () => {
    expect(loadSave(null)).toEqual({ unlocked: 1, best: {} });
  });

  it('合法存檔原樣讀入，且不共用原物件', () => {
    const raw = { unlocked: 7, best: { 1: 3, 6: 2 } };
    const save = loadSave(raw);
    expect(save).toEqual({ unlocked: 7, best: { 1: 3, 6: 2 } });
    save.best[1] = 0;
    expect(raw.best[1]).toBe(3);
  });

  it.each([
    ['unlocked 不是數字', { unlocked: '3', best: {} }],
    ['缺 best', { unlocked: 3 }],
    ['best 是 null', { unlocked: 3, best: null }],
    ['字串', 'garbage'],
    ['數字', 42],
  ])('%s → 預設存檔', (_name, raw) => {
    expect(loadSave(raw)).toEqual(defaultSave());
  });
});

describe('過關紀錄', () => {
  it('最佳星數取高者，解鎖下一關', () => {
    const save = defaultSave();
    recordWin(save, 1, 2);
    expect(save).toEqual({ unlocked: 2, best: { 1: 2 } });
    recordWin(save, 1, 1);
    expect(save.best[1]).toBe(2);
    recordWin(save, 1, 3);
    expect(save.best[1]).toBe(3);
  });

  it('重玩前面的關卡不降低解鎖進度', () => {
    const save = { unlocked: 9, best: {} };
    recordWin(save, 2, 1);
    expect(save.unlocked).toBe(9);
  });

  it('總星數', () => {
    expect(totalStars({ unlocked: 4, best: { 1: 3, 2: 2, 3: 1 } })).toBe(6);
    expect(totalStars(defaultSave())).toBe(0);
  });
});
