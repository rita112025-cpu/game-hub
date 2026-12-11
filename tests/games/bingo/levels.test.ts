import { describe, expect, it } from 'vitest';
import { CHEER_HIT, CHEER_MISS, LEVELS, WIN_TITLES } from '../../../src/games/bingo/data/levels';

// 對照 bingo-game README 關卡表（名稱、目標、抽號次數上限），24 關逐字不可變。
const README_TABLE: ReadonlyArray<[name: string, limit: number]> = [
  ['暖身賽', 35], ['四角落', 40], ['雙線', 40], ['三線', 45], ['大十字', 50], ['大叉叉', 50],
  ['外框', 62], ['笑臉', 45], ['四線', 48], ['菱形', 46], ['T 字', 46], ['L 字', 48],
  ['H 字', 56], ['棋盤', 55], ['愛心', 58], ['閃電', 40], ['中心方塊', 46], ['箭頭', 46],
  ['五線', 50], ['Z 字', 54], ['斑馬紋', 58], ['王字', 60], ['米字', 60], ['全滿王', 66],
];

// README 的目標描述：連線關卡為 need 條，圖形關卡為格數。
const GOALS: ReadonlyArray<['lines' | 'pattern', number]> = [
  ['lines', 1], ['pattern', 4], ['lines', 2], ['lines', 3], ['pattern', 9], ['pattern', 9],
  ['pattern', 16], ['pattern', 7], ['lines', 4], ['pattern', 8], ['pattern', 9], ['pattern', 9],
  ['pattern', 13], ['pattern', 13], ['pattern', 16], ['pattern', 7], ['pattern', 9], ['pattern', 9],
  ['lines', 5], ['pattern', 13], ['pattern', 15], ['pattern', 17], ['pattern', 17], ['pattern', 25],
];

describe('24 關資料', () => {
  it('共 24 關，名稱與上限和 README 一致', () => {
    expect(LEVELS.map((l) => [l.name, l.limit])).toEqual(README_TABLE);
  });

  it('每關目標型別與數量和 README 一致', () => {
    expect(LEVELS.map((l) => [l.type, l.type === 'lines' ? l.need : l.cells.length])).toEqual(GOALS);
  });

  it.each(LEVELS.map((l, i) => [i + 1, l] as const))('第 %i 關資料合法', (_n, level) => {
    expect(level.name).not.toBe('');
    expect(level.desc).not.toBe('');
    expect(Number.isInteger(level.limit) && level.limit > 0 && level.limit <= 75).toBe(true);
    if (level.type === 'pattern') {
      expect(new Set(level.cells).size).toBe(level.cells.length);
      expect(level.cells.every((c) => Number.isInteger(c) && c >= 0 && c < 25)).toBe(true);
    } else {
      expect(level.need >= 1 && level.need <= 12).toBe(true);
    }
  });

  it('最後一關是全滿王，圈滿全部 25 格', () => {
    const last = LEVELS[LEVELS.length - 1];
    expect(last.name).toBe('全滿王');
    expect(last.type === 'pattern' && [...last.cells].sort((a, b) => a - b)).toEqual(Array.from({ length: 25 }, (_, i) => i));
  });

  it('指定格位逐字保留（抽查四角落、愛心、閃電）', () => {
    const cellsOf = (name: string) => {
      const l = LEVELS.find((x) => x.name === name);
      return l?.type === 'pattern' ? l.cells : null;
    };
    expect(cellsOf('四角落')).toEqual([0, 4, 20, 24]);
    expect(cellsOf('愛心')).toEqual([1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 22]);
    expect(cellsOf('閃電')).toEqual([3, 7, 11, 12, 13, 17, 21]);
  });
});

describe('文案', () => {
  it('加油與過關文案數量照舊', () => {
    expect(CHEER_MISS).toHaveLength(5);
    expect(CHEER_HIT).toHaveLength(5);
    expect(WIN_TITLES).toEqual(['過關啦！🏆', '太神啦！🎊', '手氣爆棚！💎', '你是賓果王！👑']);
  });
});
