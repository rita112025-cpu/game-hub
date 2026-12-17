import { describe, expect, it } from 'vitest';
import { bestKey, formatBest, hardestBest, isNewBest, legacyBestKey, parseBest } from '../../../src/games/jigsaw/engine/save';

describe('紀錄鍵', () => {
  it('舊鍵與新鍵', () => {
    expect(legacyBestKey(8, 6)).toBe('jigsaw-best-8x6');
    expect(bestKey(8, 6)).toBe('best-8x6');
  });
});

describe('比較（毫秒，少者為佳）', () => {
  it('沒有舊紀錄一定是新紀錄', () => {
    expect(isNewBest(0, 999999)).toBe(true);
  });

  it.each([[60000, 59999, true], [60000, 60000, false], [60000, 60001, false]])('舊 %i、這次 %i → %s', (prev, elapsed, expected) => {
    expect(isNewBest(prev, elapsed)).toBe(expected);
  });

  it('parseBest：沒有或壞資料視為 0', () => {
    expect(parseBest('95234')).toBe(95234);
    expect(parseBest(null)).toBe(0);
    expect(parseBest('abc')).toBe(0);
    expect(parseBest('')).toBe(0);
  });

  it('formatBest：有值顯示 mm:ss，沒有顯示 —', () => {
    expect(formatBest('95234')).toBe('01:35');
    expect(formatBest(null)).toBe('—');
  });
});

describe('選單用：已完成的最難難度', () => {
  it('取最難且有紀錄者', () => {
    const data: Record<string, string> = { 'best-4x3': '30000', 'best-8x6': '95234' };
    expect(hardestBest((c, r) => data[`best-${c}x${r}`] ?? null)).toEqual({ cols: 8, rows: 6, ms: 95234 });
  });

  it('都沒有紀錄回傳 null', () => {
    expect(hardestBest(() => null)).toBeNull();
  });
});
