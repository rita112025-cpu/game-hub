import { describe, expect, it } from 'vitest';
import { LEVEL_COUNT } from '../../../src/games/neon-serpent/adapter';
import { LEVEL_DEFINITIONS, LEVELS } from '../../../src/games/neon-serpent/data/levels';
import { compileLevel } from '../../../src/games/neon-serpent/engine/compileLevel';
import { TRACKS } from '../../../src/games/neon-serpent/views/audio/tracks';
import type { LevelDefinition } from '../../../src/games/neon-serpent/types';

// 參考值由原 repo（neon-serpent 04d1acf）src/game/levels.ts 直接算出；紅線：8 關資料逐字搬移。
const REFERENCE = [
  { name: '草原', goal: 8, baseInterval: 160, minInterval: 130, speedUpPerApple: 3, wrap: false, specialFoods: ['gold'], specialChance: 0.15, music: 'meadow', legend: '.S', walls: 0, movers: 0, portals: '', mapHash: 0xd0fd3eaa },
  { name: '花園圍籬', goal: 10, baseInterval: 150, minInterval: 115, speedUpPerApple: 3, wrap: false, specialFoods: ['gold'], specialChance: 0.2, music: 'garden', legend: '#.S', walls: 28, movers: 0, portals: '', mapHash: 0x627b67aa },
  { name: '十字路口', goal: 12, baseInterval: 140, minInterval: 105, speedUpPerApple: 3, wrap: false, specialFoods: ['gold', 'ice'], specialChance: 0.25, music: 'crossroads', legend: '#.S', walls: 40, movers: 0, portals: '', mapHash: 0xaf4e3a56 },
  { name: '傳送門', goal: 12, baseInterval: 140, minInterval: 105, speedUpPerApple: 3, wrap: false, specialFoods: ['gold', 'ice'], specialChance: 0.25, music: 'portal', legend: '#.12S', walls: 20, movers: 0, portals: '12', mapHash: 0x038d9bdc },
  { name: '無盡迴廊', goal: 14, baseInterval: 130, minInterval: 95, speedUpPerApple: 3, wrap: true, specialFoods: ['gold', 'ice', 'shrink'], specialChance: 0.3, music: 'wraparound', legend: '#.S', walls: 36, movers: 0, portals: '', mapHash: 0x09751b64 },
  { name: '巡邏者', goal: 14, baseInterval: 130, minInterval: 95, speedUpPerApple: 3, wrap: false, specialFoods: ['gold', 'ice', 'shrink'], specialChance: 0.3, music: 'patrol', legend: '#.HSV', walls: 4, movers: 4, portals: '', mapHash: 0x1abc1250 },
  { name: '熔岩迷宮', goal: 16, baseInterval: 115, minInterval: 85, speedUpPerApple: 2, wrap: false, specialFoods: ['gold', 'ice', 'shrink'], specialChance: 0.35, music: 'lava', legend: '#.S', walls: 56, movers: 0, portals: '', mapHash: 0xcfa1a7a0 },
  { name: '終極之蛇', goal: 20, baseInterval: 110, minInterval: 75, speedUpPerApple: 2, wrap: false, specialFoods: ['gold', 'ice', 'shrink'], specialChance: 0.35, music: 'finale', legend: '#.12HSV', walls: 36, movers: 4, portals: '12', mapHash: 0x763a101c },
] as const;

const MUSIC_IDS = ['meadow', 'garden', 'crossroads', 'portal', 'wraparound', 'patrol', 'lava', 'finale'];

function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const count = (map: readonly string[], ch: string): number => map.join('').split(ch).length - 1;

describe('neon-serpent 關卡資料（紅線：8 關 LEVEL_DEFINITIONS）', () => {
  it('共 8 關，adapter 的 LEVEL_COUNT 與之一致', () => {
    expect(LEVEL_DEFINITIONS).toHaveLength(8);
    expect(LEVELS).toHaveLength(8);
    expect(LEVEL_COUNT).toBe(LEVELS.length);
  });

  REFERENCE.forEach((ref, i) => {
    describe(`第 ${i + 1} 關「${ref.name}」`, () => {
      const def = LEVEL_DEFINITIONS[i];

      it('參數與原碼相同', () => {
        expect({
          name: def.name,
          goal: def.goal,
          baseInterval: def.baseInterval,
          minInterval: def.minInterval,
          speedUpPerApple: def.speedUpPerApple,
          wrap: def.wrap,
          specialFoods: def.specialFoods,
          specialChance: def.specialChance,
          music: def.music,
        }).toEqual({
          name: ref.name,
          goal: ref.goal,
          baseInterval: ref.baseInterval,
          minInterval: ref.minInterval,
          speedUpPerApple: ref.speedUpPerApple,
          wrap: ref.wrap,
          specialFoods: [...ref.specialFoods],
          specialChance: ref.specialChance,
          music: ref.music,
        });
        expect(def.moverEvery).toBe(2);
      });

      it('地圖 20×20、逐字相同（雜湊）', () => {
        expect(def.map).toHaveLength(20);
        def.map.forEach((row) => expect(row).toHaveLength(20));
        expect(fnv1a(def.map.join('\n'))).toBe(ref.mapHash);
      });

      it('圖例集合、起點唯一、傳送門成對', () => {
        expect([...new Set(def.map.join(''))].sort().join('')).toBe(ref.legend);
        expect(count(def.map, 'S')).toBe(1);
        const digits = [...new Set(def.map.join('').replace(/[^1-9]/g, ''))].sort().join('');
        expect(digits).toBe(ref.portals);
        for (const d of digits) expect(count(def.map, d)).toBe(2);
        expect(count(def.map, '#')).toBe(ref.walls);
        expect(count(def.map, 'H') + count(def.map, 'V')).toBe(ref.movers);
      });

      it('編譯結果與地圖一致', () => {
        const level = LEVELS[i];
        expect(level.index).toBe(i);
        expect([level.width, level.height]).toEqual([20, 20]);
        expect(level.walls).toHaveLength(ref.walls);
        expect(level.movers).toHaveLength(ref.movers);
        expect(level.portals).toHaveLength(ref.portals.length * 2);
        expect(level.portalExits.size).toBe(ref.portals.length * 2);
        expect(def.map[level.start.y][level.start.x]).toBe('S');
        level.portals.forEach((p) => {
          const exit = level.portalExits.get(`${p.pos.x},${p.pos.y}`);
          expect(exit).toBeDefined();
          if (exit) expect(level.portalExits.get(`${exit.x},${exit.y}`)).toEqual(p.pos);
        });
      });
    });
  });

  it('配樂代號依序為 meadow … finale，且每個都有曲目', () => {
    expect(LEVEL_DEFINITIONS.map((d) => d.music)).toEqual(MUSIC_IDS);
    expect(Object.keys(TRACKS).sort()).toEqual([...MUSIC_IDS].sort());
  });
});

describe('compileLevel 的地圖檢查（原碼載入時就丟錯）', () => {
  const base: LevelDefinition = { ...LEVEL_DEFINITIONS[0], map: ['.....', '..S..', '.....'] };
  const compile = (map: string[]): (() => unknown) => () => compileLevel({ ...base, map }, 0);

  it('合法地圖可編譯，蛇身往左延伸', () => {
    expect(compile(['.....', '..S..', '.....'])).not.toThrow();
  });
  it('沒有起點', () => expect(compile(['.....'])).toThrow(/no start/));
  it('兩個起點', () => expect(compile(['..S..', '..S..'])).toThrow(/more than one start/));
  it('傳送門只有一格', () => expect(compile(['..S.1'])).toThrow(/portal 1 needs exactly 2 cells/));
  it('傳送門三格', () => expect(compile(['1.S11'])).toThrow(/portal 1 needs exactly 2 cells, found 3/));
  it('未知字元', () => expect(compile(['..S.x'])).toThrow(/unknown map character "x"/));
  it('列長不一致', () => expect(compile(['..S..', '...'])).toThrow(/row 1 has 3 columns/));
  it('起始蛇身被擋住', () => expect(compile(['.#S..'])).toThrow(/starting body cell/));
  it('起點太靠左', () => expect(compile(['.S...'])).toThrow(/starting body cell -1/));
});
