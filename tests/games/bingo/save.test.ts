import { describe, expect, it } from 'vitest';
import {
  defaultSave,
  loadSave,
  recordClear,
  SAVE_VERSION,
  startLevelIndex,
  totalStars,
} from '../../../src/games/bingo/engine/save';

const N = 24;
const roundTrip = (x: unknown): unknown => JSON.parse(JSON.stringify(x));

describe('讀檔', () => {
  it('沒有存檔：預設從第 1 關開始，不需寫回', () => {
    expect(loadSave(null, N)).toEqual({ save: defaultSave(), upgraded: false });
    expect(defaultSave()).toEqual({ v: 3, unlocked: 1, best: {} });
  });

  it('v3 存檔原樣讀入，不需寫回', () => {
    const raw = roundTrip({ v: 3, unlocked: 10, best: { 0: 3, 23: 1 } });
    expect(loadSave(raw, N)).toEqual({ save: { v: 3, unlocked: 10, best: { 0: 3, 23: 1 } }, upgraded: false });
  });

  it('v1（8 關）：全滿王星數從第 8 關搬到第 24 關', () => {
    const raw = roundTrip({ v: 1, unlocked: 8, best: { 0: 3, 7: 2 } });
    const { save, upgraded } = loadSave(raw, N);
    expect(upgraded).toBe(true);
    expect(save).toEqual({ v: SAVE_VERSION, unlocked: 8, best: { 0: 3, 23: 2 } });
  });

  it('沒有版本號視為 v1', () => {
    const { save } = loadSave(roundTrip({ unlocked: 8, best: { 7: 3 } }), N);
    expect(save.best).toEqual({ 23: 3 });
    expect(save.v).toBe(3);
  });

  it('v2（16 關）：全滿王星數從第 16 關搬到第 24 關', () => {
    const { save } = loadSave(roundTrip({ v: 2, unlocked: 16, best: { 15: 1, 3: 2 } }), N);
    expect(save.best).toEqual({ 3: 2, 23: 1 });
  });

  it('舊版但全滿王沒有星：只升版本，不動星數', () => {
    const { save, upgraded } = loadSave(roundTrip({ v: 2, unlocked: 3, best: { 0: 1 } }), N);
    expect(upgraded).toBe(true);
    expect(save).toEqual({ v: 3, unlocked: 3, best: { 0: 1 } });
  });

  it('壞資料（unlocked 不是數字）：用預設存檔並升版寫回（同原碼）', () => {
    expect(loadSave({ v: 1, unlocked: 'x' }, N)).toEqual({ save: defaultSave(), upgraded: true });
  });

  it('非物件資料視為沒有存檔', () => {
    expect(loadSave('garbage', N)).toEqual({ save: defaultSave(), upgraded: false });
    expect(loadSave(42, N)).toEqual({ save: defaultSave(), upgraded: false });
  });

  it('不修改傳入的原始物件', () => {
    const raw = roundTrip({ v: 1, unlocked: 8, best: { 7: 2 } }) as { best: Record<string, number> };
    loadSave(raw, N);
    expect(raw.best).toEqual({ 7: 2 });
  });
});

describe('過關紀錄', () => {
  it('最佳星數取較高者，解鎖下一關', () => {
    const save = defaultSave();
    recordClear(save, 0, 2, N);
    expect(save).toMatchObject({ unlocked: 2, best: { 0: 2 } });
    recordClear(save, 0, 1, N);
    expect(save.best[0]).toBe(2);
    recordClear(save, 0, 3, N);
    expect(save.best[0]).toBe(3);
  });

  it('重玩前面的關卡不會降低解鎖進度', () => {
    const save = { v: 3, unlocked: 10, best: {} };
    recordClear(save, 2, 1, N);
    expect(save.unlocked).toBe(10);
  });

  it('最後一關過關後解鎖數停在 24', () => {
    const save = { v: 3, unlocked: 24, best: {} };
    recordClear(save, 23, 3, N);
    expect(save.unlocked).toBe(24);
  });

  it('開局關卡為最新解鎖的關卡', () => {
    expect(startLevelIndex({ v: 3, unlocked: 1, best: {} }, N)).toBe(0);
    expect(startLevelIndex({ v: 3, unlocked: 7, best: {} }, N)).toBe(6);
    expect(startLevelIndex({ v: 3, unlocked: 99, best: {} }, N)).toBe(23);
  });

  it('總星數加總所有關卡', () => {
    expect(totalStars({ v: 3, unlocked: 5, best: { 0: 3, 1: 2, 4: 1 } })).toBe(6);
  });
});
