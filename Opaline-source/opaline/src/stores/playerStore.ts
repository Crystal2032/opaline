import { create } from "zustand";
import { useCatalog } from "./catalogStore";

export type Repeat = "off" | "all" | "one";

export interface PlayContext {
  type: "album" | "playlist" | "search" | "library" | "artist";
  id: string;
  name: string;
}

/**
 * What should be playing. The playback controller (src/music/audio/playback.ts)
 * makes the audio engine follow this state and reports the position back.
 */
interface PlayerState {
  queue: string[];
  original: string[];
  index: number;
  context: PlayContext | null;
  isPlaying: boolean;
  position: number;
  shuffle: boolean;
  repeat: Repeat;
  volume: number;
  muted: boolean;
  deviceId: string;
  /** Bumped whenever the position is set by the listener rather than by playback. */
  seekNonce: number;

  play: (trackIds: string[], start: number, context: PlayContext) => void;
  toggle: () => void;
  setPlaying: (playing: boolean) => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setPosition: (seconds: number) => void;
  jumpTo: (index: number) => void;
  playNext: (trackId: string) => void;
  addToQueue: (trackIds: string[]) => void;
  reorderUpcoming: (ids: string[]) => void;
  removeAt: (index: number) => void;
  clearUpcoming: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  setDevice: (id: string) => void;
}

function shuffled<T>(items: T[]) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const usePlayer = create<PlayerState>()((set, get) => {
  /** Moves to a track and starts it from the beginning. */
  const go = (index: number, playing = get().isPlaying) => set((s) => ({ index, position: 0, isPlaying: playing, seekNonce: s.seekNonce + 1 }));

  return {
    queue: [],
    original: [],
    index: 0,
    context: null,
    isPlaying: false,
    position: 0,
    shuffle: false,
    repeat: "off",
    volume: 0.72,
    muted: false,
    deviceId: "speakers",
    seekNonce: 0,

    play: (trackIds, start, context) => {
      if (!trackIds.length) return;
      const current = trackIds[start];
      if (get().shuffle) {
        const rest = shuffled(trackIds.filter((_, i) => i !== start));
        set({ queue: [current, ...rest], original: trackIds, context });
        go(0, true);
      } else {
        set({ queue: trackIds, original: trackIds, context });
        go(start, true);
      }
    },

    toggle: () => {
      if (get().queue.length) set((s) => ({ isPlaying: !s.isPlaying }));
    },

    setPlaying: (isPlaying) => set({ isPlaying }),

    next: (auto = false) => {
      const { index, queue, repeat } = get();
      if (!queue.length) return;
      if (auto && repeat === "one") go(index);
      else if (index < queue.length - 1) go(index + 1);
      else if (repeat === "all" || !auto) go(0, auto ? true : get().isPlaying);
      else set((s) => ({ isPlaying: false, position: 0, seekNonce: s.seekNonce + 1 }));
    },

    prev: () => {
      const { position, index, queue, repeat } = get();
      if (!queue.length) return;
      if (position > 3 || (index === 0 && repeat !== "all")) return go(index);
      go(index > 0 ? index - 1 : queue.length - 1);
    },

    seek: (seconds) => set((s) => ({ position: Math.max(0, seconds), seekNonce: s.seekNonce + 1 })),

    setPosition: (position) => set({ position }),

    jumpTo: (index) => go(index, true),

    // Upcoming entries stay unique so the queue can be reordered by id.
    playNext: (trackId) =>
      set((s) => {
        if (!s.queue.length) return { queue: [trackId], original: [trackId], index: 0, position: 0, seekNonce: s.seekNonce + 1 };
        if (s.queue[s.index] === trackId) return {};
        const upcoming = s.queue.slice(s.index + 1).filter((id) => id !== trackId);
        return { queue: [...s.queue.slice(0, s.index + 1), trackId, ...upcoming] };
      }),

    addToQueue: (trackIds) =>
      set((s) => {
        if (!s.queue.length) return { queue: trackIds, original: trackIds, index: 0, position: 0, seekNonce: s.seekNonce + 1 };
        const fresh = trackIds.filter((id) => id !== s.queue[s.index] && !s.queue.slice(s.index + 1).includes(id));
        return { queue: [...s.queue, ...fresh] };
      }),

    reorderUpcoming: (ids) => set((s) => ({ queue: [...s.queue.slice(0, s.index + 1), ...ids] })),

    removeAt: (i) => set((s) => ({ queue: s.queue.filter((_, j) => j !== i), index: i < s.index ? s.index - 1 : s.index })),

    clearUpcoming: () => set((s) => ({ queue: s.queue.slice(0, s.index + 1) })),

    toggleShuffle: () => {
      const { shuffle, queue, index, original } = get();
      const current = queue[index];
      if (!shuffle) {
        const rest = shuffled(queue.filter((_, i) => i !== index));
        set({ shuffle: true, original: queue, queue: current ? [current, ...rest] : rest, index: 0 });
      } else {
        set({ shuffle: false, queue: original, index: Math.max(0, original.indexOf(current)) });
      }
    },

    cycleRepeat: () => set((s) => ({ repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off" })),

    setVolume: (v) => set({ volume: Math.min(1, Math.max(0, v)), muted: false }),
    toggleMute: () => set((s) => ({ muted: !s.muted })),
    setDevice: (deviceId) => set({ deviceId }),
  };
});

export const useCurrentTrackId = () => usePlayer((s) => s.queue[s.index] as string | undefined);

/** The track that is playing, or undefined when the queue is empty. */
export function useCurrentTrack() {
  const id = useCurrentTrackId();
  return useCatalog((c) => (id ? c.tracks[id] : undefined));
}
