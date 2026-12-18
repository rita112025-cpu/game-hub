// 遊戲註冊表：選單卡片與路由都由這裡驅動。新增遊戲只要在 GAME_ENTRIES 加一筆。
import { createBingoAdapter } from '../games/bingo/adapter';
import { createEchoAdapter } from '../games/echo/adapter';
import { createJigsawAdapter } from '../games/jigsaw/adapter';
import { createWamAdapter } from '../games/whack-a-mole/adapter';
import { createMarblesAdapter } from '../games/marbles/adapter';
import { createNeonSerpentAdapter } from '../games/neon-serpent/adapter';
import type { AdapterFactory, GameAdapter, GameStorage } from './types';

export interface GameEntry {
  readonly id: string;
  readonly create: AdapterFactory;
}

export interface Registry {
  readonly games: readonly GameAdapter[];
  get(id: string): GameAdapter | undefined;
}

export const GAME_ENTRIES: readonly GameEntry[] = [
  { id: 'bingo', create: (deps) => createBingoAdapter(deps) },
  { id: 'echo', create: (deps) => createEchoAdapter(deps) },
  { id: 'jigsaw', create: (deps) => createJigsawAdapter(deps) },
  { id: 'whack-a-mole', create: (deps) => createWamAdapter(deps) },
  { id: 'marbles', create: (deps) => createMarblesAdapter(deps) },
  { id: 'neon-serpent', create: (deps) => createNeonSerpentAdapter(deps) },
];

export function createRegistry(entries: readonly GameEntry[], storageFor: (id: string) => GameStorage): Registry {
  const byId = new Map<string, GameAdapter>();
  for (const entry of entries) {
    if (byId.has(entry.id)) throw new Error(`遊戲 id 重複：${entry.id}`);
    const adapter = entry.create({ storage: storageFor(entry.id) });
    if (adapter.id !== entry.id) throw new Error(`註冊 id「${entry.id}」與 adapter id「${adapter.id}」不一致`);
    byId.set(entry.id, adapter);
  }
  const games = [...byId.values()];
  return {
    games,
    get: (id) => byId.get(id),
  };
}
