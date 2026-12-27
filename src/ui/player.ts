/** Where time comes from. Tests bring their own. */
export interface Clock {
  now: () => number;
  nextFrame: (callback: () => void) => number;
  cancel: (id: number) => void;
}

const browserClock: Clock = {
  now: () => performance.now(),
  nextFrame: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
};

export type Speed = 1 | 2;

export interface Playback {
  /** Milliseconds into the timeline. */
  time: number;
  playing: boolean;
  speed: Speed;
}

/** After a hiccup the week carries on where it was, it does not jump ahead. */
const LONGEST_FRAME = 250;

export type Player = ReturnType<typeof createPlayer>;

/** Moves one number, the time, from 0 to the end. What that moment looks like is decided elsewhere. */
export function createPlayer(duration: number, clock: Clock = browserClock) {
  let state: Playback = { time: 0, playing: false, speed: 1 };
  let last = 0;
  let frame = 0;
  const listeners = new Set<() => void>();

  const set = (change: Partial<Playback>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };

  const tick = () => {
    const now = clock.now();
    const time = Math.min(duration, state.time + Math.min(now - last, LONGEST_FRAME) * state.speed);
    last = now;
    set({ time, playing: time < duration });
    if (state.playing) frame = clock.nextFrame(tick);
  };

  const pause = () => {
    clock.cancel(frame);
    if (state.playing) set({ playing: false });
  };

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    play: () => {
      if (state.playing || state.time >= duration) return;
      last = clock.now();
      set({ playing: true });
      frame = clock.nextFrame(tick);
    },
    pause,
    setSpeed: (speed: Speed) => set({ speed }),
    /** Goes straight to a moment and stays there. */
    jumpTo: (time: number) => {
      pause();
      set({ time });
    },
  };
}
