import { describe, expect, it } from 'vitest';
import { IMAGES, DEFAULT_IMAGE } from '../../../src/games/jigsaw/data/images';
import {
  DEFAULT_COLS, DEFAULT_ROWS, FINISH_DELAY_MS, FLASH_MS, fmt, LEVELS, RELAYOUT_DEBOUNCE_MS, seededRandom, SNAP_TOLERANCE, STATS_INTERVAL_MS,
} from '../../../src/games/jigsaw/engine/rules';

describe('不可變常數', () => {
  it('難度 [[4,3],[6,4],[8,6],[12,8]]，開局 6×4', () => {
    expect(LEVELS).toEqual([[4, 3], [6, 4], [8, 6], [12, 8]]);
    expect(LEVELS.map(([c, r]) => c * r)).toEqual([12, 24, 48, 96]);
    expect([DEFAULT_COLS, DEFAULT_ROWS]).toEqual([6, 4]);
  });

  it('三張內建圖：sunset／balloon／mosaic，預設 sunset', () => {
    expect(IMAGES.map((m) => [m.key, m.name])).toEqual([
      ['sunset', '山谷夕照'],
      ['balloon', '熱氣球'],
      ['mosaic', '幾何拼貼'],
    ]);
    expect(DEFAULT_IMAGE).toBe('sunset');
  });

  it('歸位容差 0.3 格；時序常數照舊', () => {
    expect(SNAP_TOLERANCE).toBe(0.3);
    expect([STATS_INTERVAL_MS, FINISH_DELAY_MS, FLASH_MS, RELAYOUT_DEBOUNCE_MS]).toEqual([500, 450, 500, 60]);
  });
});

describe('fmt', () => {
  it.each([[0, '00:00'], [999, '00:00'], [1000, '00:01'], [59999, '00:59'], [60000, '01:00'], [95234, '01:35'], [3600000, '60:00']])(
    '%i ms → %s',
    (ms, text) => {
      expect(fmt(ms)).toBe(text);
    },
  );
});

describe('seededRandom', () => {
  it('同種子同序列，值在 [0,1)', () => {
    const a = seededRandom(7), b = seededRandom(7);
    for (let i = 0; i < 50; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v >= 0 && v < 1).toBe(true);
    }
  });
});
