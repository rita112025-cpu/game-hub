// 彩帶。搬移自 bingo-game index.html L642–L660。
// 差異（決策 B）：掛在遊戲自己的圖層而非 document.body，移除用的計時器走 TimerScope，
// 離開遊戲時一併清除；外觀參數不變。
import type { TimerScope } from '../../../common/timer';
import type { Rng } from '../engine/rules';

const COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];

export function launchConfetti(layer: HTMLElement, timers: TimerScope, rng: Rng, count = 80): void {
  for (let i = 0; i < count; i++) {
    const p = layer.ownerDocument.createElement('div');
    p.style.position = 'fixed';
    p.style.top = '-10px';
    p.style.left = rng() * 100 + 'vw';
    p.style.width = rng() * 8 + 5 + 'px';
    p.style.height = rng() * 8 + 5 + 'px';
    p.style.background = COLORS[Math.floor(rng() * COLORS.length)];
    p.style.borderRadius = rng() < 0.5 ? '50%' : '2px';
    p.style.zIndex = '100';
    p.style.pointerEvents = 'none';
    p.style.opacity = String(rng() * 0.8 + 0.2);
    p.style.animation = 'bingo-fall ' + (rng() * 2 + 2) + 's linear forwards';
    layer.appendChild(p);
    timers.setTimeout(() => p.remove(), 4500);
  }
}
