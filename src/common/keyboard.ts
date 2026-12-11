// 鍵盤綁定：每個遊戲 mount 時建一個 scope，unmount（或 hub 切換路由）時 unbindAll。
// 同一種事件在 target 上只掛一個 listener，沒有綁定時就移除，確保卸載後零殘留。

export type KeyHandler = (event: KeyboardEvent) => void;

export interface BindOptions {
  /** 預設 'keydown'。 */
  type?: 'keydown' | 'keyup';
  /** 命中時呼叫 preventDefault，預設 false。 */
  preventDefault?: boolean;
  /** 按住不放的自動重複是否觸發，預設 true（瀏覽器原生行為）。 */
  repeat?: boolean;
}

export interface KeyboardScope {
  /**
   * keys 可用 event.key（'ArrowUp'、'w'、' '）或 event.code（'Space'、'KeyW'）；
   * 單一字元不分大小寫。同一個 handler 以同樣條件重複綁定時不會重複觸發。
   * 回傳解除這一筆綁定的函式。
   */
  bind(keys: string | readonly string[], handler: KeyHandler, options?: BindOptions): () => void;
  unbindAll(): void;
  readonly bindingCount: number;
}

/** 常用鍵組：方向鍵＋WASD、空白鍵。 */
export const KEYS = {
  up: ['ArrowUp', 'w'],
  down: ['ArrowDown', 's'],
  left: ['ArrowLeft', 'a'],
  right: ['ArrowRight', 'd'],
  space: [' ', 'Space'],
} as const;

type EventType = NonNullable<BindOptions['type']>;

interface Binding {
  keys: readonly string[];
  handler: KeyHandler;
  type: EventType;
  preventDefault: boolean;
  repeat: boolean;
}

const normalize = (key: string): string => (key.length === 1 ? key.toLowerCase() : key);

function matches(binding: Binding, event: KeyboardEvent): boolean {
  const key = normalize(event.key);
  return binding.keys.some((k) => k === event.code || k === key);
}

function sameBinding(a: Binding, b: Binding): boolean {
  return (
    a.handler === b.handler &&
    a.type === b.type &&
    a.preventDefault === b.preventDefault &&
    a.repeat === b.repeat &&
    a.keys.length === b.keys.length &&
    a.keys.every((k) => b.keys.includes(k))
  );
}

export function createKeyboard(target: EventTarget = window): KeyboardScope {
  const bindings: Binding[] = [];
  const listening = new Set<EventType>();

  const onEvent = (event: Event): void => {
    if (!(event instanceof KeyboardEvent)) return;
    // 複製一份：handler 內解除綁定不影響本次派發順序
    for (const b of [...bindings]) {
      if (b.type !== event.type) continue;
      if (event.repeat && !b.repeat) continue;
      if (!matches(b, event)) continue;
      if (b.preventDefault) event.preventDefault();
      b.handler(event);
    }
  };

  const sync = (): void => {
    for (const type of ['keydown', 'keyup'] as const) {
      const needed = bindings.some((b) => b.type === type);
      if (needed && !listening.has(type)) {
        target.addEventListener(type, onEvent);
        listening.add(type);
      } else if (!needed && listening.has(type)) {
        target.removeEventListener(type, onEvent);
        listening.delete(type);
      }
    }
  };

  const remove = (binding: Binding): void => {
    const i = bindings.indexOf(binding);
    if (i >= 0) bindings.splice(i, 1);
    sync();
  };

  return {
    bind(keys, handler, options = {}) {
      const list = (typeof keys === 'string' ? [keys] : [...keys]).map(normalize);
      if (list.length === 0) throw new Error('至少要指定一個按鍵');
      const binding: Binding = {
        keys: list,
        handler,
        type: options.type ?? 'keydown',
        preventDefault: options.preventDefault ?? false,
        repeat: options.repeat ?? true,
      };
      const existing = bindings.find((b) => sameBinding(b, binding));
      if (existing) return () => remove(existing);
      bindings.push(binding);
      sync();
      return () => remove(binding);
    },
    unbindAll() {
      bindings.length = 0;
      sync();
    },
    get bindingCount() {
      return bindings.length;
    },
  };
}
