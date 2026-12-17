import { describe, expect, it } from 'vitest';
import {
  BOMB_PENALTY, CLOCK_BONUS_SECONDS, COMBO_DOUBLE_AT, FIRST_SPAWN_MS, GAME_SECONDS, gainFor, gapFor, HELMET_HP, HIT_CLEAR_MS,
  HOLE_COUNT, LOW_TIME, pickKind, POINTS, POP_MS, progressAt, stayFor, TICK_MS, type Kind,
} from '../../../src/games/whack-a-mole/engine/rules';
import { seededRng } from '../../support/rng';

const fixed = (v: number) => () => v;

describe('不可變常數', () => {
  it('30 秒、9 洞、得分表、炸彈 −20、鬧鐘 +3 秒、頭盔 2 下、連擊 3 起加倍', () => {
    expect([GAME_SECONDS, HOLE_COUNT]).toEqual([30, 9]);
    expect(POINTS).toEqual({ mole: 10, gold: 30, helmet: 25, ninja: 50 });
    expect([BOMB_PENALTY, CLOCK_BONUS_SECONDS, HELMET_HP, COMBO_DOUBLE_AT, LOW_TIME]).toEqual([20, 3, 2, 3, 5]);
  });

  it('時序常數', () => {
    expect([FIRST_SPAWN_MS, TICK_MS, HIT_CLEAR_MS, POP_MS]).toEqual([400, 1000, 180, 650]);
  });
});

describe('pickKind 機率表', () => {
  // p = 0：gold [0,.10) helmet [.10,.22) ninja 無 clock [.22,.27) bomb [.27,.35) 其餘 mole
  it.each([
    [0, 'gold'], [0.0999, 'gold'], [0.1001, 'helmet'], [0.2199, 'helmet'], [0.2201, 'clock'], [0.2699, 'clock'],
    [0.2701, 'bomb'], [0.3499, 'bomb'], [0.3501, 'mole'], [0.9999, 'mole'],
  ] as Array<[number, Kind]>)('p=0、亂數 %f → %s', (r, kind) => {
    expect(pickKind(0, fixed(r))).toBe(kind);
  });

  it('忍者在進度超過 0.2 才出現', () => {
    expect(pickKind(0.2, fixed(0.25))).toBe('clock');
    expect(pickKind(0.2001, fixed(0.25))).toBe('ninja');
  });

  // p = 1：gold .10 helmet .12 ninja .06 clock .05 bomb .18 → 炸彈到 .51
  it.each([
    [0.2799, 'ninja'], [0.2801, 'clock'], [0.3301, 'bomb'], [0.5099, 'bomb'], [0.5101, 'mole'],
  ] as Array<[number, Kind]>)('p=1、亂數 %f → %s', (r, kind) => {
    expect(pickKind(1, fixed(r))).toBe(kind);
  });

  it('只取一次亂數', () => {
    let calls = 0;
    pickKind(0.5, () => (calls++, 0.9));
    expect(calls).toBe(1);
  });

  it('抽樣比例與機率表相符（p=1，各 ±1%）', () => {
    const rng = seededRng(7);
    const n = 40000;
    const count: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const k = pickKind(1, rng);
      count[k] = (count[k] ?? 0) + 1;
    }
    const expected = { gold: 0.1, helmet: 0.12, ninja: 0.06, clock: 0.05, bomb: 0.18, mole: 0.49 };
    for (const [k, v] of Object.entries(expected)) expect(Math.abs(count[k] / n - v)).toBeLessThan(0.01);
  });
});

describe('停留與間隔', () => {
  it.each([
    ['gold', 0, 650], ['ninja', 0, 480], ['helmet', 0, 1400], ['clock', 0, 900], ['mole', 0, 1100], ['bomb', 0, 1100],
    ['mole', 1, 650], ['helmet', 1, 950], ['gold', 0.5, 425], ['ninja', 0.5, 320], ['ninja', 1, 320],
  ] as Array<[Kind, number, number]>)('%s 在 p=%f 停留 %i ms（最短 320）', (kind, p, ms) => {
    expect(stayFor(kind, p)).toBe(ms);
  });

  it.each([[0, 0, 820], [0, 1, 1020], [1, 0, 340], [0.5, 0.5, 680]])('p=%f、亂數 %f → 間隔 %i ms', (p, r, ms) => {
    expect(gapFor(p, fixed(r))).toBeCloseTo(ms, 9);
  });

  it('進度 0 → 1，30 秒後不再增加', () => {
    expect(progressAt(0)).toBe(0);
    expect(progressAt(15000)).toBe(0.5);
    expect(progressAt(45000)).toBe(1);
  });
});

describe('得分', () => {
  it.each([
    ['mole', 1, 10], ['mole', 2, 10], ['mole', 3, 20], ['gold', 3, 60], ['helmet', 5, 50], ['ninja', 2, 50], ['ninja', 9, 100],
  ] as const)('%s、連擊 %i → +%i', (kind, combo, gain) => {
    expect(gainFor(kind, combo)).toBe(gain);
  });
});
