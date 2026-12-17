import { describe, expect, it } from 'vitest';
import * as R from '../../../src/games/marbles/engine/rules';

describe('不可變常數（CLAUDE.md 紅線表）', () => {
  it('物理：G=900、R_BALL=6.5、每幀 10 子步、dt 上限 0.033、速度上限 1400', () => {
    expect([R.G, R.R_BALL, R.SUBSTEPS, R.MAX_DT, R.MAX_SPEED]).toEqual([900, 6.5, 10, 0.033, 1400]);
  });

  it('幾何', () => {
    expect([R.W, R.H, R.CX, R.CY, R.RAD]).toEqual([360, 620, 180, 190, 168]);
    expect([R.LEFT, R.DIV_X, R.DIV_W, R.LANE_X, R.LANE_REST, R.SLOT_TOP, R.BOTTOM]).toEqual([12, 316, 5, 334, 588, 532, 604]);
  });

  it('格子 50/10/20/100/20/10/50、洞口 500/200/200、5 個彈墊', () => {
    expect(R.SLOT_VALUES).toEqual([50, 10, 20, 100, 20, 10, 50]);
    expect(R.SLOT_W).toBeCloseTo(304 / 7, 12);
    expect(R.POCKETS).toEqual([
      { x: 168, y: 262, v: 500, r: 10 },
      { x: 84, y: 380, v: 200, r: 10 },
      { x: 252, y: 380, v: 200, r: 10 },
    ]);
    expect(R.BUMPERS).toEqual([
      { x: 118, y: 300, r: 10 }, { x: 218, y: 300, r: 10 }, { x: 168, y: 440, r: 10 }, { x: 60, y: 470, r: 9 }, { x: 276, y: 470, r: 9 },
    ]);
  });

  it('金珠 0.12 ×3、好運 8 秒 ×2、連擊窗口 5 秒最高 ×5、每局 10 顆、中大獎送 2 顆', () => {
    expect([R.GOLD_CHANCE, R.GOLD_MULT, R.FEVER_TIME, R.FEVER_MULT, R.COMBO_WINDOW, R.COMBO_MAX]).toEqual([0.12, 3, 8, 2, 5, 5]);
    expect([R.BALLS_PER_GAME, R.JACKPOT_BONUS_BALLS]).toEqual([10, 2]);
  });

  it('蓄力每秒 0.9、拉桿行程 26、發射速度 520 + power × 820', () => {
    expect([R.CHARGE_RATE, R.PLUNGER_TRAVEL]).toEqual([0.9, 26]);
    expect([R.launchSpeed(0), R.launchSpeed(0.5), R.launchSpeed(1)]).toEqual([520, 930, 1340]);
  });
});

describe('連擊倍率', () => {
  it.each([[1, 1], [2, 2], [3, 2], [4, 3], [6, 4], [8, 5], [9, 5], [30, 5]])('連擊 %i → ×%i', (combo, mult) => {
    expect(R.comboMult(combo)).toBe(mult);
  });
});

describe('rankFor 門檻 12000／6000／2500／900', () => {
  it.each([
    [0, '夜市新手｜老闆笑而不語'],
    [899, '夜市新手｜老闆笑而不語'],
    [900, '手氣不錯｜再來一局吧'],
    [2499, '手氣不錯｜再來一局吧'],
    [2500, '熟客等級｜老闆多送你一顆'],
    [5999, '熟客等級｜老闆多送你一顆'],
    [6000, '彈珠殺手｜老闆開始冒冷汗'],
    [11999, '彈珠殺手｜老闆開始冒冷汗'],
    [12000, '夜市彈珠之神｜老闆直接把台子收起來'],
  ])('%i 分 → %s', (s, rank) => {
    expect(R.rankFor(s)).toBe(rank);
  });
});

it('俏皮話 6 句照原版', () => {
  expect(R.QUIPS).toEqual(['哎呀，差一點！', '這格…也不錯啦', '老闆娘笑了', '再一顆試試', '手氣還沒熱喔', '老闆默默擦桌子']);
});
