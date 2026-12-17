import { vi } from 'vitest';

// jsdom 沒有 canvas 實作（getContext 回傳 null、沒有 Path2D）。這裡換成會記錄呼叫次數的假 2D context，
// 給畫布遊戲的 adapter 測試用。假 Path2D 記錄經過的點，isPointInPath 以這些點的外框判定。

export interface FakeCanvas {
  /** 各繪圖方法被呼叫的次數。 */
  calls: Map<string, number>;
  restore(): void;
}

export class FakePath2D {
  minX = Infinity;
  minY = Infinity;
  maxX = -Infinity;
  maxY = -Infinity;

  private add(...xy: number[]): void {
    for (let i = 0; i + 1 < xy.length; i += 2) {
      this.minX = Math.min(this.minX, xy[i]);
      this.maxX = Math.max(this.maxX, xy[i]);
      this.minY = Math.min(this.minY, xy[i + 1]);
      this.maxY = Math.max(this.maxY, xy[i + 1]);
    }
  }

  moveTo(x: number, y: number): void {
    this.add(x, y);
  }
  lineTo(x: number, y: number): void {
    this.add(x, y);
  }
  bezierCurveTo(...xy: number[]): void {
    this.add(...xy);
  }
  closePath(): void {}

  contains(x: number, y: number): boolean {
    return x >= this.minX && x <= this.maxX && y >= this.minY && y <= this.maxY;
  }
}

export function installFakeCanvas(): FakeCanvas {
  const calls = new Map<string, number>();
  const gradient = { addColorStop: () => undefined };
  const special: Record<string, (...args: unknown[]) => unknown> = {
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
    createPattern: () => ({}),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Number(w) * Number(h) * 4) }),
    isPointInPath: (path, x, y) => path instanceof FakePath2D && path.contains(Number(x), Number(y)),
    // 同瀏覽器：半徑為負時拋 IndexSizeError
    arc: (_x, _y, r) => {
      if (Number(r) < 0) throw new DOMException('The radius provided is negative.', 'IndexSizeError');
    },
  };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop in target) return target[prop];
      return (...args: unknown[]) => {
        calls.set(prop, (calls.get(prop) ?? 0) + 1);
        return special[prop]?.(...args);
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
  const dataUrl = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,');
  vi.stubGlobal('Path2D', FakePath2D);
  return {
    calls,
    restore: () => {
      spy.mockRestore();
      dataUrl.mockRestore();
      vi.unstubAllGlobals();
    },
  };
}
