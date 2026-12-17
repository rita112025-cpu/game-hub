// Web Audio 合成音效。hub 只建一個 AudioContext（第一次真的要出聲時才建），
// 提供主開關與主音量；每個遊戲拿到自己的 channel，各自開關、unmount 時 stopAll。
// 音色參數由各遊戲傳入，這裡不改任何遊戲原本的音色。

export interface ToneOptions {
  /** 頻率（Hz）。 */
  freq: number;
  /** 長度（秒）。 */
  duration: number;
  /** 波形，預設 'sine'。 */
  type?: OscillatorType;
  /** 起始音量 0–1，預設 0.15；之後指數衰減到靜音。 */
  volume?: number;
  /** 相對現在延遲幾秒開始。 */
  when?: number;
  /** 頻率滑動量（Hz）：播放期間指數滑到 max(40, freq + slide)；0 或省略不滑動。 */
  slide?: number;
}

/** 遊戲拿到的音效介面（GameContext.audio）。 */
export interface HubAudio {
  readonly enabled: boolean;
  setEnabled(on: boolean): void;
  playTone(options: ToneOptions): void;
  /**
   * 給要自建音訊節點的遊戲（例如配樂）：節點請接到 output。
   * 主開關或本 channel 關閉時回傳 null，且不會建立 AudioContext。
   */
  connect(): { ctx: AudioContext; output: AudioNode } | null;
  /** 停止本 channel 所有聲音並切斷輸出（unmount 時呼叫）。 */
  stopAll(): void;
}

export interface AudioEngine {
  readonly enabled: boolean;
  readonly volume: number;
  setEnabled(on: boolean): void;
  /** 0–1，超出範圍會被夾住。 */
  setVolume(volume: number): void;
  /** 同一個 id 回傳同一個 channel。 */
  channel(id: string): HubAudio;
  /** 沒有遊戲在玩時暫停 AudioContext。 */
  suspend(): Promise<void>;
}

export type AudioContextFactory = () => AudioContext;

interface Core {
  ctx: AudioContext;
  master: GainNode;
}

function defaultFactory(): AudioContext {
  const legacy = window as unknown as { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? legacy.webkitAudioContext;
  if (!Ctor) throw new Error('瀏覽器不支援 Web Audio');
  return new Ctor();
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export function createAudioEngine(factory: AudioContextFactory = defaultFactory): AudioEngine {
  let core: Core | null = null;
  let failed = false;
  let enabled = true;
  let volume = 1;
  const channels = new Map<string, HubAudio>();

  const masterLevel = (): number => (enabled ? volume : 0);

  function ensureCore(): Core | null {
    if (failed) return null;
    if (!core) {
      try {
        const ctx = factory();
        const master = ctx.createGain();
        master.gain.value = masterLevel();
        master.connect(ctx.destination);
        core = { ctx, master };
      } catch {
        failed = true;
        return null;
      }
    }
    if (core.ctx.state === 'suspended') core.ctx.resume().catch(() => undefined);
    return core;
  }

  function createChannel(): HubAudio {
    let on = true;
    let out: GainNode | null = null;
    const live = new Set<AudioScheduledSourceNode>();

    const output = (c: Core): GainNode => {
      if (!out) {
        out = c.ctx.createGain();
        out.gain.value = on ? 1 : 0;
        out.connect(c.master);
      }
      return out;
    };

    const stopAll = (): void => {
      for (const node of live) {
        try {
          node.stop();
        } catch {
          // 已經停止的節點再停會丟例外，忽略即可
        }
      }
      live.clear();
      if (out) {
        out.disconnect();
        out = null;
      }
    };

    return {
      get enabled() {
        return on;
      },
      setEnabled(value) {
        on = value;
        if (out) out.gain.value = value ? 1 : 0;
      },
      playTone({ freq, duration, type = 'sine', volume: level = 0.15, when = 0, slide = 0 }) {
        if (!enabled || !on) return;
        const c = ensureCore();
        if (!c) return;
        try {
          const t = c.ctx.currentTime + when;
          const destination = output(c);
          const osc = c.ctx.createOscillator();
          const gain = c.ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, t);
          if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + duration);
          gain.gain.setValueAtTime(level, t);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
          osc.connect(gain);
          gain.connect(destination);
          live.add(osc);
          osc.onended = () => live.delete(osc);
          osc.start(t);
          osc.stop(t + duration);
        } catch {
          // 音效失敗不影響遊戲進行
        }
      },
      connect() {
        if (!enabled || !on) return null;
        const c = ensureCore();
        return c ? { ctx: c.ctx, output: output(c) } : null;
      },
      stopAll,
    };
  }

  return {
    get enabled() {
      return enabled;
    },
    get volume() {
      return volume;
    },
    setEnabled(on) {
      enabled = on;
      if (core) core.master.gain.value = masterLevel();
    },
    setVolume(v) {
      volume = clamp01(v);
      if (core) core.master.gain.value = masterLevel();
    },
    channel(id) {
      let ch = channels.get(id);
      if (!ch) {
        ch = createChannel();
        channels.set(id, ch);
      }
      return ch;
    },
    async suspend() {
      if (core && core.ctx.state === 'running') {
        try {
          await core.ctx.suspend();
        } catch {
          // 暫停失敗只代表背景仍佔用音訊資源，不影響功能
        }
      }
    },
  };
}
