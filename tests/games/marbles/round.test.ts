import { describe, expect, it } from 'vitest';
import {
  award, createRound, endRound, isOver, jackpot, laneBall, loadBall, parseBest, press, release, startRound, tableOf, tickRound,
} from '../../../src/games/marbles/engine/round';
import { sequenceRng } from '../../support/rng';

function playing() {
  const r = createRound(0);
  startRound(r);
  return r;
}

describe('開局與裝填', () => {
  it('開局：10 顆、分數歸零、連擊與好運歸零', () => {
    const r = createRound(300);
    Object.assign(r, { score: 99, left: 2, combo: 4, comboTimer: 2, fever: 3, goldSeen: true });
    startRound(r);
    expect(r).toMatchObject({ score: 0, left: 10, combo: 0, comboTimer: 0, fever: 0, goldSeen: false, playing: true, best: 300 });
    expect(r.balls).toEqual([]);
  });

  it('裝填：剩餘 −1，彈珠停在發射道；亂數順序為金珠 → 顏色', () => {
    const r = playing();
    expect(loadBall(r, sequenceRng([0.5, 0.25]))).toEqual({ gold: false, forced: false });
    expect(r.left).toBe(9);
    expect(r.balls[0]).toMatchObject({ x: 334, y: 588, vx: 0, vy: 0, state: 'lane', hue: 90, gold: false });
    expect(laneBall(r)).toBe(r.balls[0]);
  });

  it('發射道上已有彈珠或沒有剩餘時不裝填', () => {
    const r = playing();
    loadBall(r, () => 0.5);
    expect(loadBall(r, () => 0.5)).toBeNull();
    r.balls = [];
    r.left = 0;
    expect(loadBall(r, () => 0.5)).toBeNull();
  });

  it('金珠機率 0.12（< 0.12 才是金珠）', () => {
    const r = playing();
    expect(loadBall(r, sequenceRng([0.1199, 0]))?.gold).toBe(true);
    r.balls = [];
    expect(loadBall(r, sequenceRng([0.12, 0]))?.gold).toBe(false);
  });

  it('保底：前面都沒出金珠，最後一顆變壓軸金珠', () => {
    const r = playing();
    const results = [];
    for (let i = 0; i < 10; i++) {
      results.push(loadBall(r, () => 0.9));
      r.balls = [];
    }
    expect(results.slice(0, 9).every((x) => x?.gold === false)).toBe(true);
    expect(results[9]).toEqual({ gold: true, forced: true });
  });

  it('已出過金珠就不保底', () => {
    const r = playing();
    loadBall(r, sequenceRng([0, 0]));
    r.balls = [];
    for (let i = 0; i < 9; i++) {
      expect(loadBall(r, () => 0.9)?.gold).toBe(false);
      r.balls = [];
    }
  });

  it('中大獎送的 2 顆也算進「最後一顆」的判定', () => {
    const r = playing();
    for (let i = 0; i < 9; i++) {
      loadBall(r, () => 0.9);
      r.balls = [];
    }
    jackpot(r);
    expect(r.left).toBe(3);
    expect(loadBall(r, () => 0.9)?.gold).toBe(false);
    r.balls = [];
    loadBall(r, () => 0.9);
    r.balls = [];
    expect(loadBall(r, () => 0.9)).toEqual({ gold: true, forced: true });
  });
});

describe('計分', () => {
  it('連擊 +1、重設 5 秒窗口；倍率 1、2、2、3…', () => {
    const r = playing();
    const gains = [1, 2, 3, 4, 5].map(() => award(r, 10, false).gain);
    expect(gains).toEqual([10, 20, 20, 30, 30]);
    expect(r.comboTimer).toBe(5);
    expect(r.score).toBe(110);
  });

  it('格子分數 × 連擊 × 好運 ×2 × 金珠 ×3', () => {
    const r = playing();
    r.combo = 9;
    r.fever = 1;
    expect(award(r, 100, true)).toEqual({ gain: 100 * 5 * 2 * 3, cm: 5 });
  });

  it('中大獎：好運 8 秒、再送 2 顆', () => {
    const r = playing();
    r.left = 4;
    jackpot(r);
    expect([r.fever, r.left]).toEqual([8, 6]);
  });
});

describe('每幀倒數', () => {
  it('連擊窗口用完歸零；好運倒數到 0 為止', () => {
    const r = playing();
    award(r, 10, false);
    r.fever = 0.02;
    tickRound(r, 0.033);
    expect(r.fever).toBe(0);
    for (let i = 0; i < 150; i++) tickRound(r, 0.033); // 共 151 幀 ≈ 4.98 秒
    expect(r.combo).toBe(1);
    tickRound(r, 0.033);
    expect(r.combo).toBe(0);
  });

  it('蓄力每秒 +0.9，上限 1', () => {
    const r = playing();
    r.charging = true;
    tickRound(r, 0.5);
    expect(r.power).toBeCloseTo(0.45, 12);
    tickRound(r, 2);
    expect(r.power).toBe(1);
  });
});

describe('拉桿', () => {
  it('彈珠停在拉桿上才能蓄力；放開以 520 + power × 820 射出', () => {
    const r = playing();
    expect(press(r)).toBe(false);
    loadBall(r, () => 0.5);
    const b = r.balls[0];
    b.y = 586;
    expect(press(r)).toBe(false);
    b.y = 588;
    expect(press(r)).toBe(true);
    r.power = 0.5;
    expect(tableOf(r).plunger).toBe(13);
    expect(release(r)).toBe(true);
    expect(b.vy).toBe(-930);
    expect([r.charging, r.power, tableOf(r).plunger]).toEqual([false, 0, 0]);
  });

  it('沒在蓄力時放開無作用；回合外不能蓄力', () => {
    const r = playing();
    expect(release(r)).toBe(false);
    const idle = createRound(0);
    expect(press(idle)).toBe(false);
  });
});

describe('結束', () => {
  it('彈珠全部打完才結束', () => {
    const r = playing();
    r.left = 0;
    expect(isOver(r)).toBe(true);
    loadBall(r, () => 0.5);
    r.balls.push(r.balls[0] ?? { x: 0, y: 0, vx: 0, vy: 0, state: 'field', still: 0, hue: 0, gold: false, trail: [], done: false });
    expect(isOver(r)).toBe(false);
  });

  it('分數高於最高分才更新；連擊與好運歸零', () => {
    const r = createRound(500);
    startRound(r);
    Object.assign(r, { score: 800, combo: 3, comboTimer: 2, fever: 4, charging: true, power: 0.4 });
    expect(endRound(r)).toEqual({ score: 800, best: 800, newBest: true });
    expect(r).toMatchObject({ playing: false, combo: 0, comboTimer: 0, fever: 0, charging: false, power: 0 });
    startRound(r);
    r.score = 800;
    expect(endRound(r).newBest).toBe(false);
  });

  it('parseBest 同原碼 +raw || 0', () => {
    expect([parseBest('1200'), parseBest(null), parseBest('x'), parseBest('12.5')]).toEqual([1200, 0, 0, 12.5]);
  });

  it('每局各自一份彈墊閃光狀態', () => {
    const a = createRound(0), b = createRound(0);
    a.bumpers[0].flash = 0.15;
    expect(b.bumpers[0].flash).toBe(0);
  });
});
