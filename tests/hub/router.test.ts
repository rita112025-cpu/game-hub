import { afterEach, describe, expect, it } from 'vitest';
import { gameHref, parseHash, startRouter, type Route } from '../../src/app/router';

describe('parseHash', () => {
  it.each([
    ['', { name: 'menu' }],
    ['#', { name: 'menu' }],
    ['#/', { name: 'menu' }],
    ['#/unknown', { name: 'menu' }],
    ['#/game/', { name: 'menu' }],
    ['#/game/bingo', { name: 'game', id: 'bingo' }],
    ['#/game/bingo/', { name: 'game', id: 'bingo' }],
    ['#/game/neon-serpent', { name: 'game', id: 'neon-serpent' }],
    ['#/game/a/b', { name: 'menu' }],
    ['#/game/%E0%A4%A', { name: 'menu' }],
  ] as const)('%s', (hash, expected) => {
    expect(parseHash(hash)).toEqual(expected);
  });

  it('與 gameHref 互為反函式', () => {
    expect(parseHash(gameHref('web-chess'))).toEqual({ name: 'game', id: 'web-chess' });
  });
});

describe('startRouter', () => {
  let stop: (() => void) | undefined;

  afterEach(() => {
    stop?.();
    stop = undefined;
    history.replaceState(null, '', '#/');
  });

  function navigate(hash: string): void {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  it('啟動時渲染目前路由，且不呼叫 leave', () => {
    history.replaceState(null, '', '#/game/bingo');
    const calls: string[] = [];
    stop = startRouter(window, {
      leave: () => calls.push('leave'),
      render: (r: Route) => calls.push(`render:${r.name}`),
    });
    expect(calls).toEqual(['render:game']);
  });

  it('每次切換都先 leave 再 render', () => {
    history.replaceState(null, '', '#/');
    const calls: string[] = [];
    stop = startRouter(window, {
      leave: () => calls.push('leave'),
      render: (r: Route) => calls.push(r.name === 'game' ? `game:${r.id}` : 'menu'),
    });
    navigate('#/game/echo');
    navigate('#/');
    expect(calls).toEqual(['menu', 'leave', 'game:echo', 'leave', 'menu']);
  });

  it('停止後不再回應 hashchange', () => {
    const calls: string[] = [];
    stop = startRouter(window, { leave: () => calls.push('leave'), render: () => calls.push('render') });
    stop();
    navigate('#/game/echo');
    expect(calls).toEqual(['render']);
  });
});
