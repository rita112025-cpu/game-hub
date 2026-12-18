// 存檔讀寫。搬移自 neon-serpent src/utils/storage.ts，函式簽名照舊；
// 原碼直接讀寫 localStorage，hub 內改由 adapter 掛載時綁定 hub 的 GameStorage（命名空間 game-hub:neon-serpent:*）。
import type { GameStorage } from '../../../common/storage';

/** hub 命名空間內的鍵（原碼的 key 見 LEGACY_KEYS）。 */
export const STORAGE_KEYS = {
  highScore: 'high-score',
  unlockedLevel: 'unlocked-level',
  difficulty: 'difficulty',
  soundEnabled: 'sound-enabled',
  soundVolume: 'sound-volume',
  musicEnabled: 'music-enabled',
} as const;

/** 舊 repo 的 localStorage key → 新鍵。 */
export const LEGACY_KEYS: ReadonlyArray<[string, string]> = [
  ['snake-high-score', STORAGE_KEYS.highScore],
  ['neon-serpent-unlocked-level', STORAGE_KEYS.unlockedLevel],
  ['neon-serpent-difficulty', STORAGE_KEYS.difficulty],
  ['neon-serpent-sound-enabled', STORAGE_KEYS.soundEnabled],
  ['neon-serpent-sound-volume', STORAGE_KEYS.soundVolume],
  ['neon-serpent-music-enabled', STORAGE_KEYS.musicEnabled],
];

let backing: GameStorage | null = null;

export function bindStorage(storage: GameStorage | null): void {
  backing = storage;
}

export function readString(key: string): string | null {
  return backing ? backing.getItem(key) : null;
}

export function writeString(key: string, value: string): void {
  backing?.setItem(key, value);
}

export function readNumber(key: string, fallback: number): number {
  const raw = readString(key);
  if (raw === null) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export function readBoolean(key: string, fallback: boolean): boolean {
  const raw = readString(key);
  return raw === null ? fallback : raw === '1';
}

export function writeBoolean(key: string, value: boolean): void {
  writeString(key, value ? '1' : '0');
}
