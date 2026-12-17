import { vi } from 'vitest';

// jsdom 沒有 canvas 實作（getContext 回傳 null）。這裡換成會記錄呼叫次數的假 2D context，
// 給畫布遊戲的 adapter 測試用。

export interface FakeCanvas {
  /** 各繪圖方法被呼叫的次數。 */
  calls: Map<string, number>;
  restore(): void;
}

export function installFakeCanvas(): FakeCanvas {
  const calls = new Map<string, number>();
  const gradient = { addColorStop: () => undefined };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop in target) return target[prop];
      return (..._args: unknown[]) => {
        calls.set(prop, (calls.get(prop) ?? 0) + 1);
        return prop === 'createRadialGradient' || prop === 'createLinearGradient' ? gradient : undefined;
      };
    },
    set(target, prop, value) {
      if (typeof prop === 'string') target[prop] = value;
      return true;
    },
  });
  const spy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  return { calls, restore: () => spy.mockRestore() };
}
