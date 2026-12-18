// 由原 repo（neon-serpent 04d1acf）src/game/engine.ts 以 replay.ts 驅動算出，勿手改。
import type { ReplaySummary } from './replay';

export interface GoldenCase extends ReplaySummary {
  lv: number;
  diff: 'easy' | 'medium' | 'hard';
  seed: number;
}

export const GOLDEN: GoldenCase[] = [
  {
    "lv": 0,
    "diff": "medium",
    "seed": 101,
    "status": "levelComplete",
    "ticks": 101,
    "score": 250,
    "lives": 2,
    "applesEaten": 8,
    "length": 7,
    "head": {
      "x": 13,
      "y": 9
    },
    "intervalSum": 15197,
    "events": "eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 crash eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 spawn:gold eat:apple:4:40 clear:50"
  },
  {
    "lv": 1,
    "diff": "medium",
    "seed": 102,
    "status": "gameOver",
    "ticks": 329,
    "score": 330,
    "lives": 0,
    "applesEaten": 8,
    "length": 8,
    "head": {
      "x": 19,
      "y": 15
    },
    "intervalSum": 45969,
    "events": "eat:apple:1:10 eat:apple:2:20 crash eat:apple:1:10 eat:apple:2:20 spawn:gold crash eat:apple:1:10 eat:apple:1:10 eat:apple:2:20 spawn:gold eat:apple:3:30 eat:gold:4:200 crash"
  },
  {
    "lv": 2,
    "diff": "medium",
    "seed": 103,
    "status": "levelComplete",
    "ticks": 307,
    "score": 380,
    "lives": 2,
    "applesEaten": 12,
    "length": 6,
    "head": {
      "x": 15,
      "y": 0
    },
    "intervalSum": 38348,
    "events": "eat:apple:1:10 spawn:ice specialExpired eat:apple:1:10 eat:apple:1:10 eat:apple:2:20 spawn:gold specialExpired eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 eat:apple:5:50 crash eat:apple:1:10 spawn:gold eat:apple:1:10 specialExpired eat:apple:1:10 clear:150"
  },
  {
    "lv": 3,
    "diff": "medium",
    "seed": 104,
    "status": "playing",
    "ticks": 800,
    "score": 0,
    "lives": 2,
    "applesEaten": 0,
    "length": 3,
    "head": {
      "x": 4,
      "y": 1
    },
    "intervalSum": 112000,
    "events": "crash"
  },
  {
    "lv": 4,
    "diff": "medium",
    "seed": 105,
    "status": "levelComplete",
    "ticks": 293,
    "score": 630,
    "lives": 2,
    "applesEaten": 14,
    "length": 9,
    "head": {
      "x": 11,
      "y": 4
    },
    "intervalSum": 33541,
    "events": "eat:apple:1:10 eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 eat:apple:5:50 eat:apple:6:50 eat:apple:7:50 crash eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 clear:250"
  },
  {
    "lv": 5,
    "diff": "medium",
    "seed": 106,
    "status": "levelComplete",
    "ticks": 349,
    "score": 910,
    "lives": 2,
    "applesEaten": 14,
    "length": 6,
    "head": {
      "x": 1,
      "y": 5
    },
    "intervalSum": 39187,
    "events": "eat:apple:1:10 spawn:shrink specialExpired eat:apple:1:10 eat:apple:2:20 spawn:gold specialExpired eat:apple:1:10 spawn:ice eat:apple:1:10 specialExpired eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 eat:apple:5:50 spawn:gold eat:gold:6:250 eat:apple:7:50 eat:apple:8:50 spawn:ice crash eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 clear:300"
  },
  {
    "lv": 6,
    "diff": "medium",
    "seed": 107,
    "status": "playing",
    "ticks": 800,
    "score": 0,
    "lives": 3,
    "applesEaten": 0,
    "length": 3,
    "head": {
      "x": 3,
      "y": 12
    },
    "intervalSum": 92000,
    "events": ""
  },
  {
    "lv": 7,
    "diff": "medium",
    "seed": 108,
    "status": "gameOver",
    "ticks": 321,
    "score": 260,
    "lives": 0,
    "applesEaten": 10,
    "length": 5,
    "head": {
      "x": 14,
      "y": 15
    },
    "intervalSum": 31692,
    "events": "eat:apple:1:10 eat:apple:2:20 crash eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 spawn:gold eat:apple:5:50 eat:apple:6:50 specialExpired crash eat:apple:1:10 eat:apple:2:20 spawn:gold specialExpired crash"
  },
  {
    "lv": 0,
    "diff": "easy",
    "seed": 7,
    "status": "levelComplete",
    "ticks": 150,
    "score": 280,
    "lives": 5,
    "applesEaten": 8,
    "length": 11,
    "head": {
      "x": 12,
      "y": 10
    },
    "intervalSum": 28974,
    "events": "eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 eat:apple:5:50 eat:apple:6:50 eat:apple:1:10 eat:apple:2:20 clear:50"
  },
  {
    "lv": 3,
    "diff": "hard",
    "seed": 8,
    "status": "playing",
    "ticks": 800,
    "score": 10,
    "lives": 1,
    "applesEaten": 1,
    "length": 3,
    "head": {
      "x": 5,
      "y": 6
    },
    "intervalSum": 82442,
    "events": "eat:apple:1:10 crash"
  },
  {
    "lv": 5,
    "diff": "hard",
    "seed": 9,
    "status": "levelComplete",
    "ticks": 372,
    "score": 1070,
    "lives": 1,
    "applesEaten": 14,
    "length": 7,
    "head": {
      "x": 2,
      "y": 14
    },
    "intervalSum": 31013,
    "events": "eat:apple:1:10 spawn:shrink eat:shrink:1:20 eat:apple:2:20 spawn:shrink eat:shrink:3:60 eat:apple:4:40 eat:apple:5:50 spawn:shrink eat:apple:6:50 specialExpired eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 spawn:shrink eat:shrink:5:100 eat:apple:6:50 eat:apple:7:50 crash eat:apple:1:10 eat:apple:2:20 spawn:gold eat:gold:3:150 eat:apple:4:40 clear:300"
  },
  {
    "lv": 7,
    "diff": "easy",
    "seed": 10,
    "status": "victory",
    "ticks": 673,
    "score": 1140,
    "lives": 1,
    "applesEaten": 20,
    "length": 6,
    "head": {
      "x": 7,
      "y": 12
    },
    "intervalSum": 76216,
    "events": "eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 spawn:gold eat:apple:1:10 crash eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 spawn:shrink eat:shrink:1:20 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 spawn:ice eat:ice:5:50 eat:apple:6:50 spawn:ice crash eat:apple:1:10 spawn:gold eat:gold:2:100 crash eat:apple:1:10 eat:apple:2:20 eat:apple:3:30 eat:apple:4:40 spawn:shrink eat:shrink:5:100 eat:apple:6:50 crash eat:apple:1:10 spawn:shrink portal specialExpired eat:apple:1:10 eat:apple:2:20 victory"
  }
];
