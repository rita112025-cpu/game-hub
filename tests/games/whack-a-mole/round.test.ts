import { describe, expect, it } from 'vitest';
import type { Kind } from '../../../src/games/whack-a-mole/engine/rules';
import {
  clearWhacked, createRound, endRound, hideHole, parseBest, spawn, startRound, tick, whack, type Round,
} from '../../../src/games/whack-a-mole/engine/round';

function running(best = 0): Round {
  const r = createRound(best);
  startRound(r, 0);
  return r;
}

function put(r: Round, i: number, kind: Kind): void {
  r.holes[i] = { kind, hp: kind === 'helmet' ? 2 : 1, whacked: false };
}

describe('開局', () => {
  it('分數 0、30 秒、連擊 0、洞全空', () => {
    const r = createRound(80);
    r.score = 55;
    r.combo = 4;
    put(r, 3, 'mole');
    startRound(r, 1234);
    expect(r).toMatchObject({ score: 0, timeLeft: 30, combo: 0, running: true, startedAt: 1234, best: 80 });
    expect(r.holes.every((h) => h.kind === null)).toBe(true);
  });

  it('parseBest 同原碼', () => {
    expect(parseBest('120')).toBe(120);
    expect(parseBest(null)).toBe(0);
    expect(parseBest('abc')).toBe(0);
    expect(parseBest('12.9')).toBe(12);
  });
});

describe('冒出', () => {
  it('亂數順序：選洞 → 角色 → 間隔', () => {
    const r = running();
    const seq = [0.5, 0.05, 0.25];
    const res = spawn(r, 0, () => seq.shift() ?? 0);
    expect(res).toEqual({ spawned: { index: 4, kind: 'gold', stay: 650 }, gap: 870 });
    expect(r.holes[4]).toEqual({ kind: 'gold', hp: 1, whacked: false });
  });

  it('只選空洞；頭盔有 2 點血', () => {
    const r = running();
    for (let i = 0; i < 8; i++) put(r, i, 'mole');
    const res = spawn(r, 0, () => 0.15);
    expect(res?.spawned).toMatchObject({ index: 8, kind: 'helmet' });
    expect(r.holes[8].hp).toBe(2);
  });

  it('沒有空洞：不冒出但仍排下一次', () => {
    const r = running();
    for (let i = 0; i < 9; i++) put(r, i, 'mole');
    expect(spawn(r, 0, () => 0)).toEqual({ spawned: null, gap: 820 });
  });

  it('依回合進度調整角色與時間', () => {
    const r = running();
    const res = spawn(r, 30000, () => 0.25);
    expect(res?.spawned).toMatchObject({ kind: 'ninja', stay: 320 });
    expect(res?.gap).toBeCloseTo(390, 9);
  });

  it('回合沒在進行時不冒出', () => {
    expect(spawn(createRound(0), 0, () => 0)).toBeNull();
  });
});

describe('敲擊', () => {
  it('地鼠 +10，連擊 3 起加倍並累計', () => {
    const r = running();
    const gains: number[] = [];
    for (let n = 0; n < 4; n++) {
      put(r, 0, 'mole');
      const res = whack(r, 0);
      if (res.type === 'score') gains.push(res.gain);
    }
    expect(gains).toEqual([10, 10, 20, 20]);
    expect(r.score).toBe(60);
    expect(r.combo).toBe(4);
  });

  it('金地鼠 +30、忍者 +50', () => {
    const r = running();
    put(r, 0, 'gold');
    put(r, 1, 'ninja');
    expect(whack(r, 0)).toEqual({ type: 'score', kind: 'gold', gain: 30, combo: 1 });
    expect(whack(r, 1)).toEqual({ type: 'score', kind: 'ninja', gain: 50, combo: 2 });
  });

  it('頭盔要打 2 下：第一下只叮一聲，不計分、不影響連擊', () => {
    const r = running();
    r.combo = 2;
    put(r, 0, 'helmet');
    expect(whack(r, 0)).toEqual({ type: 'dent' });
    expect([r.score, r.combo, r.holes[0].hp]).toEqual([0, 2, 1]);
    expect(whack(r, 0)).toEqual({ type: 'score', kind: 'helmet', gain: 50, combo: 3 });
  });

  it('鬧鐘 +3 秒，可超過 30 秒，不影響連擊', () => {
    const r = running();
    r.combo = 2;
    put(r, 0, 'clock');
    expect(whack(r, 0)).toEqual({ type: 'clock', timeLeft: 33 });
    expect(r.combo).toBe(2);
  });

  it('炸彈 −20、連擊歸零，分數最低到 0', () => {
    const r = running();
    r.score = 15;
    r.combo = 5;
    put(r, 0, 'bomb');
    expect(whack(r, 0)).toEqual({ type: 'bomb' });
    expect([r.score, r.combo]).toEqual([0, 0]);
  });

  it('同一隻不能打兩次；空洞與回合外無作用', () => {
    const r = running();
    put(r, 0, 'mole');
    whack(r, 0);
    expect(whack(r, 0)).toEqual({ type: 'ignored' });
    expect(whack(r, 1)).toEqual({ type: 'ignored' });
    const idle = createRound(0);
    put(idle, 0, 'mole');
    expect(whack(idle, 0)).toEqual({ type: 'ignored' });
  });

  it('打中後清空洞不影響連擊', () => {
    const r = running();
    put(r, 0, 'mole');
    whack(r, 0);
    clearWhacked(r, 0);
    expect(r.holes[0].kind).toBeNull();
    expect(r.combo).toBe(1);
  });
});

describe('逃走與連擊', () => {
  it.each(['mole', 'gold', 'helmet', 'ninja'] as Kind[])('%s 沒被打到就收起：連擊歸零', (kind) => {
    const r = running();
    r.combo = 4;
    put(r, 0, kind);
    hideHole(r, 0);
    expect(r.combo).toBe(0);
    expect(r.holes[0].kind).toBeNull();
  });

  it.each(['bomb', 'clock'] as Kind[])('%s 收起不影響連擊', (kind) => {
    const r = running();
    r.combo = 4;
    put(r, 0, kind);
    hideHole(r, 0);
    expect(r.combo).toBe(4);
  });

  it('頭盔只敲一下就逃走：連擊歸零', () => {
    const r = running();
    r.combo = 4;
    put(r, 0, 'helmet');
    whack(r, 0);
    hideHole(r, 0);
    expect(r.combo).toBe(0);
  });
});

describe('倒數與結束', () => {
  it('每秒減 1，到 0 結束', () => {
    const r = running();
    r.timeLeft = 2;
    expect(tick(r)).toBe(false);
    expect(tick(r)).toBe(true);
  });

  it('結束：收起所有洞且不斷連擊；分數高於最高分才更新', () => {
    const r = running(50);
    r.score = 70;
    r.combo = 3;
    put(r, 2, 'mole');
    expect(endRound(r)).toEqual({ score: 70, best: 70, isBest: true });
    expect(r.running).toBe(false);
    expect(r.combo).toBe(3);
    expect(r.holes.every((h) => h.kind === null)).toBe(true);
  });

  it('同分不算新紀錄', () => {
    const r = running(70);
    r.score = 70;
    expect(endRound(r)).toEqual({ score: 70, best: 70, isBest: false });
  });

  it('0 分對 0 最高分不算新紀錄', () => {
    expect(endRound(running(0))).toEqual({ score: 0, best: 0, isBest: false });
  });
});
