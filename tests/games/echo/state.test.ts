import { describe, expect, it } from 'vitest';
import type { Dir } from '../../../src/games/echo/engine/maze';
import { WAVE_MS, WAVE_R } from '../../../src/games/echo/engine/rules';
import { buildSegs, createState, fail, firePulse, move, updateWaves } from '../../../src/games/echo/engine/state';

/** 第 1 關最短路徑（由原版算出）。 */
const LEVEL1_PATH: Dir[] = [1, 2, 1, 0, 1, 1, 1, 2, 2, 2, 2, 3, 0, 0, 3, 3, 3, 2, 2, 1, 0, 1, 2, 2, 1, 1];

describe('開局', () => {
  it('預設種子、起點左上、脈衝滿額', () => {
    const s = createState(1);
    expect(s).toMatchObject({ level: 1, seed: 7936, n: 6, px: 0, py: 0, total: 17, pulses: 17, status: 'play', reveal: false });
    expect(s.waves).toEqual([]);
  });

  it('指定種子（重試沿用）', () => {
    expect(createState(3, 555).seed).toBe(555);
    expect(createState(3, null).seed).toBe(23774);
  });

  it('關卡至少為 1、取整數', () => {
    expect(createState(0).level).toBe(1);
    expect(createState(2.7).level).toBe(2);
  });

  it('牆段數：內牆＋外框各算一次', () => {
    const s = createState(1);
    const segs = buildSegs(s.maze);
    // 完美迷宮 n×n 有 n*n-1 條通道；全部可能牆 = 2n(n+1)，減掉通道
    expect(segs).toHaveLength(2 * 6 * 7 - (36 - 1));
    expect(segs.every((g) => g.litAt === -1e9)).toBe(true);
  });
});

describe('移動與撞牆', () => {
  it('照最短路徑走到出口過關，不扣脈衝', () => {
    const s = createState(1);
    const results = LEVEL1_PATH.map((d) => move(s, d, 0).result);
    expect(results.slice(0, -1).every((r) => r === 'moved')).toBe(true);
    expect(results[results.length - 1]).toBe('win');
    expect(s.status).toBe('win');
    expect(s.pulses).toBe(17);
    expect(move(s, 1, 0).result).toBe('ignored');
  });

  it('撞牆：扣一次脈衝、抖動、照亮附近的牆', () => {
    const s = createState(1);
    const r = move(s, 0, 1234);
    expect(r).toEqual({ result: 'bump', ending: false });
    expect(s.pulses).toBe(16);
    expect(s.shake).toBe(1);
    expect([s.px, s.py]).toEqual([0, 0]);
    const lit = s.segs.filter((g) => g.litAt === 1234);
    expect(lit.length).toBeGreaterThan(0);
    expect(lit.every((g) => Math.hypot(g.mx - 0.5, g.my - 0.5) < 0.75)).toBe(true);
  });

  it('用完最後一次脈衝（撞牆也算）進入 ending，之後不能移動', () => {
    const s = createState(1);
    s.pulses = 1;
    expect(move(s, 0, 0)).toEqual({ result: 'bump', ending: true });
    expect(s.status).toBe('ending');
    expect(move(s, 1, 0).result).toBe('ignored');
    expect([s.px, s.py]).toEqual([0, 0]);
  });
});

describe('脈衝', () => {
  it('發出脈衝：扣一次、從玩家中心擴散', () => {
    const s = createState(1);
    expect(firePulse(s, 500)).toEqual({ fired: true, ending: false });
    expect(s.pulses).toBe(16);
    expect(s.waves).toEqual([{ t0: 500, x: 0.5, y: 0.5 }]);
  });

  it('最後一發進入 ending；之後不能再發', () => {
    const s = createState(1);
    s.pulses = 1;
    expect(firePulse(s, 0)).toEqual({ fired: true, ending: true });
    expect(firePulse(s, 0)).toEqual({ fired: false, ending: false });
    expect(s.pulses).toBe(0);
  });

  it('失敗：揭露整張迷宮', () => {
    const s = createState(1);
    fail(s);
    expect(s).toMatchObject({ status: 'fail', reveal: true });
  });

  it('擴散中照亮半徑內的牆；滿 WAVE_MS 後移除', () => {
    const s = createState(1);
    firePulse(s, 0);
    updateWaves(s, WAVE_MS / 2);
    const r = 0.5 * WAVE_R;
    const lit = s.segs.filter((g) => g.litAt === WAVE_MS / 2);
    expect(lit.length).toBeGreaterThan(0);
    expect(lit.every((g) => Math.hypot(g.mx - 0.5, g.my - 0.5) <= r)).toBe(true);
    expect(s.segs.filter((g) => g.litAt < 0).every((g) => Math.hypot(g.mx - 0.5, g.my - 0.5) > r)).toBe(true);
    updateWaves(s, WAVE_MS);
    expect(s.waves).toEqual([]);
  });

  it('同一波不重複照亮已照過的牆', () => {
    const s = createState(1);
    firePulse(s, 0);
    updateWaves(s, 400);
    updateWaves(s, 500);
    expect(s.segs.some((g) => g.litAt === 400)).toBe(true);
  });
});

describe('時間戳早於脈衝發出時間（RAF 與 performance.now 的差距）', () => {
  it('updateWaves 不照亮任何牆、也不移除這一波', () => {
    const s = createState(1);
    firePulse(s, 1000);
    updateWaves(s, 990);
    expect(s.segs.every((g) => g.litAt === -1e9)).toBe(true);
    expect(s.waves).toHaveLength(1);
  });
});
