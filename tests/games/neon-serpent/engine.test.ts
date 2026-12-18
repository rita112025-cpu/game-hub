import { describe, expect, it } from 'vitest';
import {
  COMBO_WINDOW_TICKS,
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  EXPIRY_WARNING_TICKS,
  FOODS,
  INITIAL_LENGTH,
  LEVEL_CLEAR_BONUS,
  MAX_COMBO_MULTIPLIER,
  SHRINK_AMOUNT,
  SLOW_DURATION_TICKS,
  SLOW_FACTOR,
} from '../../../src/games/neon-serpent/engine/config';
import * as engine from '../../../src/games/neon-serpent/engine/engine';
import { LEVELS } from '../../../src/games/neon-serpent/data/levels';
import type { Food, GameState, Position } from '../../../src/games/neon-serpent/types';
import { seededRng, sequenceRng } from '../../support/rng';
import { replay } from './replay';
import { GOLDEN } from './replay.golden';

const { createGame, getTickInterval, nextLevel, queueDirection, retryLevel, startPlaying, step, togglePause } = engine;

const zero = (): number => 0;
const apple = (pos: Position): Food => ({ kind: 'apple', pos, ttl: null });

/** 第 1 關（空地圖）開局，蛇頭 (10,10) 朝右，蘋果放在遠處 (0,0)。 */
function playing(levelIndex = 0, difficulty: GameState['difficulty'] = 'medium'): GameState {
  return startPlaying(createGame(levelIndex, difficulty, zero));
}

describe('neon-serpent 常數（紅線）', () => {
  it('三種難度', () => {
    expect(DIFFICULTIES).toEqual({
      easy: { label: '簡單', speedFactor: 1.3, lives: 5 },
      medium: { label: '中等', speedFactor: 1, lives: 3 },
      hard: { label: '困難', speedFactor: 0.75, lives: 2 },
    });
    expect(DIFFICULTY_ORDER).toEqual(['easy', 'medium', 'hard']);
  });

  it('食物表', () => {
    expect(FOODS).toEqual({
      apple: { label: '蘋果', points: 10, ttl: null },
      gold: { label: '金蘋果', points: 50, ttl: 45 },
      ice: { label: '冰晶（減速）', points: 10, ttl: 45 },
      shrink: { label: '縮小藥（尾巴變短）', points: 20, ttl: 45 },
    });
  });

  it('其餘數值', () => {
    expect([INITIAL_LENGTH, COMBO_WINDOW_TICKS, MAX_COMBO_MULTIPLIER, SLOW_DURATION_TICKS, SLOW_FACTOR, SHRINK_AMOUNT, LEVEL_CLEAR_BONUS, EXPIRY_WARNING_TICKS]).toEqual([
      3, 30, 5, 40, 1.5, 3, 50, 12,
    ]);
  });
});

describe('與原碼逐局比對（固定亂數的自動對局）', () => {
  GOLDEN.forEach(({ lv, diff, seed, ...expected }) => {
    it(`第 ${lv + 1} 關 ${diff} seed ${seed}：${expected.status}`, () => {
      expect(replay(engine, seededRng(seed), seededRng(seed * 31 + 1), lv, diff, 800)).toEqual(expected);
    });
  });
});

describe('開局', () => {
  it('ready 狀態、蛇長 3 往左延伸、生命依難度', () => {
    const g = createGame(0, 'hard', zero);
    expect(g.status).toBe('ready');
    expect(g.snake).toEqual([{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]);
    expect(g.direction).toBe('RIGHT');
    expect(g.lives).toBe(2);
    expect(g.apple).toEqual(apple({ x: 0, y: 0 }));
    expect(createGame(0, 'easy', zero).lives).toBe(5);
  });

  it('蘋果從空格中依亂數挑，不會落在蛇、牆或傳送門上', () => {
    for (let i = 0; i < LEVELS.length; i++) {
      const rng = seededRng(i + 1);
      for (let n = 0; n < 30; n++) {
        const g = createGame(i, 'medium', rng);
        const key = `${g.apple.pos.x},${g.apple.pos.y}`;
        expect(g.level.wallKeys.has(key)).toBe(false);
        expect(g.level.portalExits.has(key)).toBe(false);
        expect(g.snake.some((s) => s.x === g.apple.pos.x && s.y === g.apple.pos.y)).toBe(false);
      }
    }
  });

  it('startPlaying 只從 ready 進入；togglePause 在 playing／paused 間切換', () => {
    const g = createGame(0, 'medium', zero);
    const p = startPlaying(g);
    expect(p.status).toBe('playing');
    expect(startPlaying(p)).toBe(p);
    expect(togglePause(p).status).toBe('paused');
    expect(togglePause(togglePause(p)).status).toBe('playing');
    expect(togglePause(g)).toBe(g);
  });
});

describe('移動與轉向', () => {
  it('非 playing 時 step 不變', () => {
    const g = createGame(0, 'medium', zero);
    expect(step(g, zero)).toEqual({ state: g, events: [] });
  });

  it('每步前進一格、尾巴跟上', () => {
    const { state, events } = step(playing(), zero);
    expect(state.snake).toEqual([{ x: 11, y: 10 }, { x: 10, y: 10 }, { x: 9, y: 10 }]);
    expect(state.tick).toBe(1);
    expect(events).toEqual([]);
  });

  it('轉向佇列：拒絕同向、反向，最多 2 個，非 playing 拒絕', () => {
    const p = playing();
    expect(queueDirection(p, 'RIGHT').accepted).toBe(false);
    expect(queueDirection(p, 'LEFT').accepted).toBe(false);
    const a = queueDirection(p, 'UP');
    expect(a.accepted).toBe(true);
    expect(queueDirection(a.state, 'DOWN').accepted).toBe(false);
    const b = queueDirection(a.state, 'LEFT');
    expect(b.state.queuedDirections).toEqual(['UP', 'LEFT']);
    expect(queueDirection(b.state, 'DOWN').accepted).toBe(false);
    expect(queueDirection(createGame(0, 'medium', zero), 'UP').accepted).toBe(false);
  });

  it('佇列每步套用一個', () => {
    const q = queueDirection(queueDirection(playing(), 'UP').state, 'LEFT').state;
    const s1 = step(q, zero).state;
    expect(s1.snake[0]).toEqual({ x: 10, y: 9 });
    expect(s1.queuedDirections).toEqual(['LEFT']);
    expect(step(s1, zero).state.snake[0]).toEqual({ x: 9, y: 9 });
  });

  it('頭可以進入尾巴剛離開的格子', () => {
    const s: GameState = { ...playing(), snake: [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }], direction: 'RIGHT' };
    expect(step(s, zero).state.status).toBe('playing');
  });
});

describe('撞擊', () => {
  it('出界：扣一條命 → lifeLost；最後一條命 → gameOver', () => {
    const edge: GameState = { ...playing(), snake: [{ x: 19, y: 3 }, { x: 18, y: 3 }, { x: 17, y: 3 }] };
    const r = step(edge, zero);
    expect(r.state.status).toBe('lifeLost');
    expect(r.state.lives).toBe(2);
    expect(r.events).toEqual([{ type: 'crash' }]);
    expect(step({ ...edge, lives: 1 }, zero).state.status).toBe('gameOver');
  });

  it('撞自己', () => {
    const s: GameState = {
      ...playing(),
      snake: [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }],
    };
    expect(step(s, zero).state.status).toBe('lifeLost');
  });

  it('撞牆', () => {
    const lv = LEVELS[1];
    const wall = lv.walls[0];
    const s: GameState = { ...playing(1), snake: [{ x: wall.x - 1, y: wall.y }], direction: 'RIGHT' };
    expect(step(s, zero).events).toEqual([{ type: 'crash' }]);
  });

  it('撞巡邏者', () => {
    const base = playing(5);
    const m = base.movers[0];
    const s: GameState = { ...base, snake: [{ x: m.pos.x, y: m.pos.y - 1 }], direction: 'DOWN' };
    expect(step(s, zero).state.status).toBe('lifeLost');
  });

  it('retryLevel 保留分數與已吃蘋果，直接 playing', () => {
    const lost: GameState = { ...playing(), status: 'lifeLost', score: 70, applesEaten: 4, lives: 2 };
    const r = retryLevel(lost, zero);
    expect([r.status, r.score, r.applesEaten, r.lives, r.snake.length]).toEqual(['playing', 70, 4, 2, 3]);
  });
});

describe('穿越邊界與傳送門', () => {
  it('第 5 關（wrap）從右邊出去會從左邊回來', () => {
    const base = playing(4);
    const y = base.level.walls.every((w) => w.y !== 0) ? 0 : [...Array(20).keys()].find((r) => [0, 17, 18, 19].every((x) => !base.level.wallKeys.has(`${x},${r}`))) ?? 0;
    const s: GameState = { ...base, snake: [{ x: 19, y }, { x: 18, y }, { x: 17, y }], apple: apple({ x: 5, y: (y + 5) % 20 }) };
    const r = step(s, zero);
    expect(r.state.status).toBe('playing');
    expect(r.state.snake[0]).toEqual({ x: 0, y });
  });

  it('第 4 關踩上傳送門會從另一端出來', () => {
    const base = playing(3);
    const portal = base.level.portals.find((p) => !base.level.wallKeys.has(`${p.pos.x - 1},${p.pos.y}`) && p.pos.x > 0);
    expect(portal).toBeDefined();
    if (!portal) return;
    const exit = base.level.portalExits.get(`${portal.pos.x},${portal.pos.y}`);
    const s: GameState = { ...base, snake: [{ x: portal.pos.x - 1, y: portal.pos.y }], direction: 'RIGHT', apple: apple({ x: 0, y: 19 }) };
    const r = step(s, zero);
    expect(r.events).toEqual([{ type: 'portal' }]);
    expect(r.state.snake[0]).toEqual(exit);
  });
});

describe('吃食物、連擊與特殊食物', () => {
  const front = (s: GameState, food: Food | null, special: Food | null = null): GameState => ({
    ...s,
    apple: food ?? s.apple,
    special,
  });

  it('吃蘋果：+10、變長、計數、生新蘋果', () => {
    const r = step(front(playing(), apple({ x: 11, y: 10 })), sequenceRng([0, 0.99]));
    expect(r.state.score).toBe(10);
    expect(r.state.snake).toHaveLength(4);
    expect(r.state.applesEaten).toBe(1);
    expect(r.state.combo).toBe(1);
    expect(r.state.apple.pos).toEqual({ x: 0, y: 0 });
    expect(r.events).toEqual([{ type: 'eat', food: 'apple', combo: 1, points: 10 }]);
  });

  it('連擊：30 步內再吃 ×2，倍率上限 5；超過 30 步重算', () => {
    const s = { ...front(playing(), apple({ x: 11, y: 10 })), combo: 1, ticksSinceEat: COMBO_WINDOW_TICKS - 1 };
    expect(step(s, sequenceRng([0, 0.99])).events[0]).toEqual({ type: 'eat', food: 'apple', combo: 2, points: 20 });
    expect(step({ ...s, combo: 7 }, sequenceRng([0, 0.99])).events[0]).toEqual({ type: 'eat', food: 'apple', combo: 8, points: 50 });
    expect(step({ ...s, ticksSinceEat: COMBO_WINDOW_TICKS }, sequenceRng([0, 0.99])).events[0]).toMatchObject({ combo: 1, points: 10 });
  });

  it('吃蘋果後依機率生特殊食物（第 1 關只有金蘋果，機率 0.15）', () => {
    const s = front(playing(), apple({ x: 11, y: 10 }));
    const spawned = step(s, sequenceRng([0, 0.14, 0, 0.5]));
    expect(spawned.events).toContainEqual({ type: 'specialSpawned', food: 'gold' });
    expect(spawned.state.special).toMatchObject({ kind: 'gold', ttl: 45 });
    expect(step(s, sequenceRng([0, 0.15])).state.special).toBeNull();
  });

  it('金蘋果 +50，不算蘋果數', () => {
    const s = front(playing(), null, { kind: 'gold', pos: { x: 11, y: 10 }, ttl: 45 });
    const r = step(s, zero);
    expect([r.state.score, r.state.applesEaten, r.state.special, r.state.snake.length]).toEqual([50, 0, null, 4]);
  });

  it('冰晶：減速 40 步，間隔 ×1.5', () => {
    const s = front(playing(), null, { kind: 'ice', pos: { x: 11, y: 10 }, ttl: 45 });
    const r = step(s, zero).state;
    expect(r.slowTicks).toBe(SLOW_DURATION_TICKS);
    expect(getTickInterval(r)).toBe(240);
    expect(step(r, zero).state.slowTicks).toBe(39);
  });

  it('縮小藥：+20，長度減 3 但不少於 3', () => {
    const long: Position[] = Array.from({ length: 8 }, (_, i) => ({ x: 10 - i, y: 10 }));
    const s = { ...front(playing(), null, { kind: 'shrink', pos: { x: 11, y: 10 }, ttl: 45 }), snake: long };
    const r = step(s, zero).state;
    expect(r.score).toBe(20);
    expect(r.snake).toHaveLength(9 - SHRINK_AMOUNT);
    const short = step({ ...s, snake: long.slice(0, 3) }, zero).state;
    expect(short.snake).toHaveLength(3);
  });

  it('特殊食物倒數，歸零時消失', () => {
    const s = front(playing(), null, { kind: 'gold', pos: { x: 0, y: 19 }, ttl: 2 });
    const a = step(s, zero);
    expect(a.state.special?.ttl).toBe(1);
    const b = step(a.state, zero);
    expect(b.state.special).toBeNull();
    expect(b.events).toEqual([{ type: 'specialExpired' }]);
  });
});

describe('過關與速度', () => {
  it('吃到目標數過關，獎勵 50 × 關卡序號', () => {
    const s = { ...playing(2), apple: apple({ x: 0, y: 0 }) };
    const head = s.snake[0];
    const r = step({ ...s, applesEaten: s.level.goal - 1, apple: apple({ x: head.x + 1, y: head.y }) }, zero);
    expect(r.state.status).toBe('levelComplete');
    expect(r.state.score).toBe(10 + LEVEL_CLEAR_BONUS * 3);
    expect(r.events).toContainEqual({ type: 'levelComplete', bonus: 150 });
  });

  it('最後一關過關是 victory', () => {
    const s = playing(7);
    const head = s.snake[0];
    const r = step({ ...s, applesEaten: s.level.goal - 1, apple: apple({ x: head.x + 1, y: head.y }) }, zero);
    expect(r.state.status).toBe('victory');
    expect(r.events).toContainEqual({ type: 'victory' });
  });

  it('nextLevel 帶分數與生命、蘋果數歸零', () => {
    const done: GameState = { ...playing(0), status: 'levelComplete', score: 250, lives: 2, applesEaten: 8 };
    const n = nextLevel(done, zero);
    expect([n.level.index, n.status, n.score, n.lives, n.applesEaten]).toEqual([1, 'playing', 250, 2, 0]);
  });

  it('間隔 = max(min, base − 加速 × 蘋果數) × 難度倍率，四捨五入', () => {
    expect(getTickInterval(playing(0, 'medium'))).toBe(160);
    expect(getTickInterval(playing(0, 'hard'))).toBe(120);
    expect(getTickInterval(playing(0, 'easy'))).toBe(208);
    expect(getTickInterval({ ...playing(0), applesEaten: 5 })).toBe(145);
    expect(getTickInterval({ ...playing(0), applesEaten: 20 })).toBe(130);
    expect(getTickInterval({ ...playing(7, 'easy'), applesEaten: 3 })).toBe(135);
  });
});

describe('巡邏者', () => {
  it('每 2 步移動一次，遇障礙折返', () => {
    const s = { ...playing(5), apple: apple({ x: 0, y: 0 }) };
    const t1 = step(s, zero).state;
    expect(t1.movers).toEqual(s.movers);
    const t2 = step(t1, zero).state;
    t2.movers.forEach((m, i) => {
      const from = s.movers[i].pos;
      expect(Math.abs(m.pos.x - from.x) + Math.abs(m.pos.y - from.y)).toBe(1);
      expect(s.level.wallKeys.has(`${m.pos.x},${m.pos.y}`)).toBe(false);
    });
  });
});
