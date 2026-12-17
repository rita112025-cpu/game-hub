import { describe, expect, it } from 'vitest';
import { DIVIDERS } from '../../../src/games/marbles/engine/board';
import { collideCircle, step, type Ball, type PhysicsEvent, type Table } from '../../../src/games/marbles/engine/physics';
import { BUMPERS, SLOT_VALUES, type Random } from '../../../src/games/marbles/engine/rules';
import { buildPins } from '../../../src/games/marbles/engine/board';
import { seededRng } from '../../support/rng';

// 對照值是把原 repo 的 step／collideCircle（L182–L227、L333–L431）原樣執行得到的：
// 同一個 seededRng 種子、固定子步 0.0033 秒。原碼撞彈墊時會先取 1 個亂數（音高）再噴 5 顆粒子（每顆 5 個亂數），
// 這裡的 emit 照樣取 26 個亂數，讓兩邊的亂數序列一致；撞釘子的「叮」聲在對照時被節流擋掉，不取亂數。

type State = [number, number, number, number, Ball['state']];

const ball = (o: Partial<Ball>): Ball => ({
  x: 334, y: 588, vx: 0, vy: 0, state: 'lane', still: 0, hue: 0, gold: false, trail: [], done: false, ...o,
});

function run(seed: number, b: Ball, h: number, max: number) {
  const random: Random = seededRng(seed);
  const table: Table = { pins: buildPins(), bumpers: BUMPERS.map((q) => ({ ...q, flash: 0 })), dividers: DIVIDERS, plunger: 0 };
  const events: Array<[string, ...unknown[]]> = [];
  const emit = (e: PhysicsEvent): void => {
    if (e.type === 'bumper') for (let i = 0; i < 26; i++) random();
    if (e.type === 'pocket') {
      events.push(['award', e.pocket.v]);
      if (e.pocket.v >= 500) events.push(['jackpot']);
    }
    if (e.type === 'slot') events.push(['award', SLOT_VALUES[e.index]]);
  };
  const cps: Record<number, State> = {};
  let n = 0;
  for (; n < max && !b.done; n++) {
    step(b, h, table, random, emit);
    if ([50, 200, 500].includes(n + 1)) cps[n + 1] = [b.x, b.y, b.vx, b.vy, b.state];
  }
  return { steps: n, end: [b.x, b.y, b.vx, b.vy, b.state] as State, still: b.still, cps, events, flash: table.bumpers.map((q) => q.flash) };
}

function expectState(actual: State, expected: State): void {
  expect(actual[4]).toBe(expected[4]);
  for (let i = 0; i < 4; i++) expect(actual[i]).toBeCloseTo(expected[i] as number, 5);
}

interface Reference {
  name: string;
  seed: number;
  ball: Partial<Ball>;
  max: number;
  steps: number;
  end: State;
  cps: Record<number, State>;
  events: Array<[string, ...unknown[]]>;
  flash0: number;
}

const H = 0.0033;

const REFERENCES: Reference[] = [
  {
    name: '全力發射：繞過拱頂，落在 50 分格', seed: 11, ball: { vy: -1340 }, max: 20000, steps: 990,
    end: [306.12869, 598.579421, 23.523222, 637.30624, 'field'],
    cps: {
      50: [334, 379.396275, 0, -1191.5, 'lane'],
      200: [146.600747, 31.99133, -807.614449, 172.179844, 'field'],
      500: [270.32124, 68.576801, 352.330451, 266.418909, 'field'],
    },
    events: [['award', 50]], flash0: 0,
  },
  {
    name: '半力發射：撞彈墊後進中央 500 杯', seed: 12, ball: { vy: -(520 + 0.5 * 820) }, max: 20000, steps: 980,
    end: [164.657605, 258.601481, 111.152263, 71.206786, 'field'],
    cps: {
      50: [334, 447.046275, 0, -781.5, 'lane'],
      200: [334, 171.2001, 0, -336, 'lane'],
      500: [223.759271, 236.630093, -397.994119, 36.397811, 'field'],
    },
    events: [['award', 500], ['jackpot']], flash0: 0.15,
  },
  {
    name: '力道不足：滑回拉桿上停住', seed: 13, ball: { vy: -520 }, max: 2000, steps: 2000,
    end: [334, 588, 0, 0, 'lane'],
    cps: { 50: [334, 514.696275, 0, -371.5, 'lane'], 200: [334, 441.8001, 0, 74, 'lane'], 500: [334, 588, 0, 0, 'lane'] },
    events: [], flash0: 0,
  },
  {
    name: '場上落下：穿過釘陣落在 10 分格', seed: 14, ball: { x: 100, y: 200, state: 'field' }, max: 20000, steps: 1565,
    end: [262.178228, 598.25628, 130.291642, 456.997315, 'field'],
    cps: {
      50: [100, 212.496275, 0, 148.5, 'field'],
      200: [119.192013, 257.58242, 57.676843, -47.053078, 'field'],
      500: [148.656766, 296.355254, 2.799646, 60.361669, 'field'],
    },
    events: [['award', 10]], flash0: 0,
  },
  {
    name: '落在彈墊上：被踢開後落在 100 分格', seed: 15, ball: { x: 118.5, y: 270, state: 'field' }, max: 20000, steps: 587,
    end: [160.785062, 599.323671, 102.632924, 575.18715, 'field'],
    cps: {
      50: [121.387394, 282.944843, 0, 148.5, 'field'],
      200: [182.752713, 273.348539, -201.077908, 148.396033, 'field'],
      500: [197.180483, 470.852981, -256.582311, 316.79715, 'field'],
    },
    events: [['award', 100]], flash0: 0.15,
  },
  {
    name: '正上方落進中央杯', seed: 16, ball: { x: 168, y: 250, vy: 50, state: 'field' }, max: 20000, steps: 25,
    end: [168, 257.310325, 0, 124.25, 'field'], cps: {}, events: [['award', 500], ['jackpot']], flash0: 0,
  },
];

describe('step 與原版逐步一致', () => {
  it.each(REFERENCES)('$name', (ref) => {
    const out = run(ref.seed, ball(ref.ball), H, ref.max);
    expect(out.steps).toBe(ref.steps);
    expectState(out.end, ref.end);
    for (const [n, s] of Object.entries(ref.cps)) expectState(out.cps[Number(n)], s);
    expect(out.events).toEqual(ref.events);
    expect(out.flash[0]).toBe(ref.flash0);
  });

  it('卡住超過 1.2 秒：往上推並隨機往左或右踢', () => {
    const out = run(17, ball({ x: 150, y: 215, state: 'field', still: 1.2 }), 0.001, 1);
    expectState(out.end, [150, 215.0009, 150.825107, -219.1, 'field']);
    expect(out.still).toBe(0);
  });
});

describe('發射道', () => {
  it('蓄力時停靠點跟著拉桿往下', () => {
    const b = ball({});
    step(b, 0.0033, { pins: [], bumpers: [], dividers: [], plunger: 13 }, () => 0.5, () => undefined);
    expect(b.y).toBe(588 + 0.0033 * 0.0033 * 900);
    for (let i = 0; i < 400; i++) step(b, 0.0033, { pins: [], bumpers: [], dividers: [], plunger: 13 }, () => 0.5, () => undefined);
    expect(b.y).toBe(601);
  });
});

describe('collideCircle', () => {
  it('沒碰到或正在離開：回傳 false 且不取亂數', () => {
    let calls = 0;
    const random = () => (calls++, 0.5);
    expect(collideCircle(ball({ x: 0, y: 0 }), 20, 0, 3, 0.68, random)).toBe(false);
    expect(collideCircle(ball({ x: 0, y: 0, vx: -10 }), 5, 0, 3, 0.68, random)).toBe(false);
    expect(calls).toBe(0);
  });

  it('撞進去：推出到相切、依彈性反彈並加上 ±30 的橫向偏移，回傳法向速度', () => {
    const b = ball({ x: 0, y: 0, vy: 0, vx: 100 });
    expect(collideCircle(b, 5, 0, 3, 0.68, () => 1)).toBe(100);
    expect(b.x).toBe(5 - 9.5);
    expect(b.vx).toBeCloseTo(100 - 1.68 * 100 + 30, 9);
  });
});
