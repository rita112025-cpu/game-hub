// localStorage 封裝：每個遊戲一個命名空間 game-hub:<game>:<key>。
// localStorage 在私密模式或被封鎖時會丟例外，所以每次存取都有防護。

export interface GameStorage {
  readonly gameId: string;
  getItem(key: string): string | null;
  /** 寫入成功回傳 true。 */
  setItem(key: string, value: string): boolean;
  removeItem(key: string): void;
  /** 讀 JSON；不存在或格式壞掉時回傳 fallback。 */
  getJSON<T>(key: string, fallback: T): T;
  setJSON(key: string, value: unknown): boolean;
  /**
   * 舊 repo 的鍵（不含命名空間）搬到新鍵，只做一次：
   * 有紀錄就不再搬；新鍵已有值不覆蓋；舊鍵保留不刪。實際搬了才回傳 true。
   */
  migrate(oldKey: string, newKey: string): boolean;
}

export type StorageBackend = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'game-hub';

export function namespacedKey(gameId: string, key: string): string {
  return `${PREFIX}:${gameId}:${key}`;
}

function migrationMarker(gameId: string, oldKey: string): string {
  return namespacedKey(gameId, `migrated:${oldKey}`);
}

function safeGet(backend: StorageBackend, fullKey: string): string | null {
  try {
    return backend.getItem(fullKey);
  } catch {
    return null;
  }
}

function safeSet(backend: StorageBackend, fullKey: string, value: string): boolean {
  try {
    backend.setItem(fullKey, value);
    return true;
  } catch {
    return false;
  }
}

function defaultBackend(): StorageBackend | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** localStorage 無法使用時退回記憶體，遊戲仍可玩、只是不存檔。 */
function memoryBackend(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

export function createGameStorage(gameId: string, backend?: StorageBackend): GameStorage {
  if (!/^[a-z0-9-]+$/.test(gameId)) throw new Error(`遊戲 id 格式錯誤：${gameId}`);
  const store = backend ?? defaultBackend() ?? memoryBackend();
  const full = (key: string): string => namespacedKey(gameId, key);

  return {
    gameId,
    getItem: (key) => safeGet(store, full(key)),
    setItem: (key, value) => safeSet(store, full(key), value),
    removeItem(key) {
      try {
        store.removeItem(full(key));
      } catch {
        // 移除失敗不影響遊戲進行
      }
    },
    getJSON<T>(key: string, fallback: T): T {
      const raw = safeGet(store, full(key));
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    setJSON(key, value) {
      let raw: string;
      try {
        raw = JSON.stringify(value);
      } catch {
        return false;
      }
      return safeSet(store, full(key), raw);
    },
    migrate(oldKey, newKey) {
      const marker = migrationMarker(gameId, oldKey);
      if (safeGet(store, marker) !== null) return false;
      const oldValue = safeGet(store, oldKey);
      const hasNew = safeGet(store, full(newKey)) !== null;
      const copied = oldValue !== null && !hasNew && safeSet(store, full(newKey), oldValue);
      safeSet(store, marker, '1');
      return copied;
    },
  };
}
