import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../../src/games/bingo/data/levels';
import {
  canDraw,
  createRound,
  drawBall,
  evaluate,
  goalDone,
  goalProgress,
  hotCells,
  useWild,
  type Round,
} from '../../../src/games/bingo/engine/round';
import { RANGES, LETTERS } from '../../../src/games/bingo/engine/rules';
import { seededRng, sequenceRng } from '../../support/rng';

const levelIndex = (name: string): number => LEVELS.findIndex((l) => l.name === name);

/** 讓下一顆抽出的球是指定號碼。 */
function rigNext(round: Round, ball: number): void {
  const i = round.remaining.indexOf(ball);
  if (i === -1) throw new Error(`球 ${ball} 已抽過`);
  round.remaining.splice(i, 1);
  round.remaining.push(ball);
}

function mark(round: Round, cells: readonly number[]): void {
  cells.forEach((c) => (round.marked[c] = true));
}

describe('發卡與洗球', () => {
  it('每欄號碼在該字母範圍內且不重複，只有中央格預先圈起', () => {
    const round = createRound(0, seededRng(42));
    for (let c = 0; c < 5; c++) {
      const [lo, hi] = RANGES[LETTERS[c]];
      const col = [0, 1, 2, 3, 4].map((r) => round.card[r * 5 + c]);
      expect(col.every((n) => n >= lo && n <= hi)).toBe(true);
      expect(new Set(col).size).toBe(5);
    }
    expect(round.marked.map((m, i) => (m ? i : -1)).filter((i) => i >= 0)).toEqual([12]);
  });

  it('球池為 1–75 各一顆', () => {
    const round = createRound(0, seededRng(3));
    expect([...round.remaining].sort((a, b) => a - b)).toEqual(Array.from({ length: 75 }, (_, i) => i + 1));
  });

  it('同種子產生同一張卡（亂數可注入、可重現）', () => {
    expect(createRound(5, seededRng(9)).card).toEqual(createRound(5, seededRng(9)).card);
  });

  it('不存在的關卡丟錯', () => {
    expect(() => createRound(24, seededRng(1))).toThrow();
  });
});

describe('抽號與金球', () => {
  it('先從尾端取球，再以 rng() < 0.1 判定金球', () => {
    const round = createRound(0, seededRng(1));
    const last = round.remaining[round.remaining.length - 1];
    const r = drawBall(round, sequenceRng([0.0999]));
    expect(r.ball).toBe(last);
    expect(r.golden).toBe(true);
    expect(round.wild).toBe(1);
  });

  it('rng() 剛好 0.1 不是金球', () => {
    const round = createRound(0, seededRng(1));
    expect(drawBall(round, sequenceRng([0.1])).golden).toBe(false);
    expect(round.wild).toBe(0);
  });

  it('大量抽樣金球比例約 10%（±1%）', () => {
    const rng = seededRng(2024);
    let golden = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const round = createRound(0, rng);
      if (drawBall(round, rng).golden) golden++;
    }
    expect(golden / N).toBeGreaterThan(0.09);
    expect(golden / N).toBeLessThan(0.11);
  });

  it('命中時圈格、記錄命中、連續命中加一；沒命中歸零', () => {
    const round = createRound(0, seededRng(5));
    const target = round.card[0];
    rigNext(round, target);
    const r1 = drawBall(round, sequenceRng([0.5]));
    expect(r1).toMatchObject({ ball: target, hit: true, idx: 0, golden: false });
    expect(round.marked[0]).toBe(true);
    expect(round.hits.has(target)).toBe(true);
    expect(round.combo).toBe(1);

    const miss = Array.from({ length: 75 }, (_, i) => i + 1).find((n) => !round.card.includes(n) && round.remaining.includes(n));
    rigNext(round, miss as number);
    const r2 = drawBall(round, sequenceRng([0.5]));
    expect(r2.hit).toBe(false);
    expect(r2.idx).toBe(-1);
    expect(round.combo).toBe(0);
    expect(round.drawnBalls).toEqual([target, miss]);
  });

  it('到達抽號上限後不能再抽', () => {
    const round = createRound(levelIndex('暖身賽'), seededRng(8));
    for (let i = 0; i < 35; i++) {
      expect(canDraw(round)).toBe(true);
      drawBall(round, () => 0.5);
    }
    expect(canDraw(round)).toBe(false);
  });
});

describe('萬用星', () => {
  it('有星且格子未圈時可用，用掉一顆', () => {
    const round = createRound(0, seededRng(1));
    round.wild = 2;
    expect(useWild(round, 3)).toBe(true);
    expect(round.marked[3]).toBe(true);
    expect(round.wild).toBe(1);
  });

  it('沒有星、格子已圈或已結束時不能用', () => {
    const round = createRound(0, seededRng(1));
    expect(useWild(round, 3)).toBe(false);
    round.wild = 1;
    expect(useWild(round, 12)).toBe(false);
    round.finished = true;
    expect(useWild(round, 3)).toBe(false);
    expect(round.wild).toBe(1);
  });
});

describe('目標進度與判定', () => {
  it('連線關卡：完成 1 條線即過關，新線只宣告一次', () => {
    const round = createRound(levelIndex('雙線'), seededRng(1));
    mark(round, [0, 1, 2, 3, 4]);
    const ev1 = evaluate(round);
    expect(ev1.freshLines.map((l) => l.id)).toEqual(['r0']);
    expect(ev1.outcome).toBe('continue');
    expect(goalProgress(round)).toEqual({ have: 1, need: 2, unit: '條' });
    expect(evaluate(round).freshLines).toEqual([]);
    mark(round, [5, 10, 15, 20]);
    const ev2 = evaluate(round);
    expect(ev2.freshLines.map((l) => l.id)).toEqual(['c0']);
    expect(ev2.outcome).toBe('clear');
  });

  it('圖形關卡：圈滿目標格才過關，連線不算', () => {
    const round = createRound(levelIndex('四角落'), seededRng(1));
    mark(round, [10, 11, 13, 14]);
    expect(evaluate(round).freshLines).toEqual([]);
    expect(goalProgress(round)).toEqual({ have: 0, need: 4, unit: '格' });
    mark(round, [0, 4, 20, 24]);
    expect(goalDone(round)).toBe(true);
    expect(evaluate(round).outcome).toBe('clear');
  });

  it('次數用完且沒有萬用星：失敗', () => {
    const round = createRound(levelIndex('全滿王'), seededRng(1));
    while (canDraw(round)) drawBall(round, () => 0.5);
    expect(evaluate(round)).toMatchObject({ outcome: 'fail', wildRescue: false });
  });

  it('次數用完但還有萬用星：不判失敗，提示救援', () => {
    const round = createRound(levelIndex('全滿王'), seededRng(1));
    while (canDraw(round)) drawBall(round, () => 0.5);
    round.wild = 1;
    expect(evaluate(round)).toMatchObject({ outcome: 'continue', wildRescue: true });
  });

  it('hotCells：連線關卡為只差 1 格的線的缺格', () => {
    const round = createRound(levelIndex('暖身賽'), seededRng(1));
    mark(round, [0, 1, 2, 3]);
    expect([...hotCells(round)]).toEqual([4]);
    expect(evaluate(round).hot).toBe(true);
  });

  it('hotCells：圖形關卡剩 2 格以內才標出缺格', () => {
    const round = createRound(levelIndex('四角落'), seededRng(1));
    mark(round, [0]);
    expect(hotCells(round).size).toBe(0);
    mark(round, [4]);
    expect([...hotCells(round)].sort((a, b) => a - b)).toEqual([20, 24]);
  });
});
