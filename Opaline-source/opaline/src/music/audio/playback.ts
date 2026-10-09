// Keeps the audio engine in step with the player store, records listening
// history, saves the player's state, and connects Windows media controls.

import { catalog } from "@/stores/catalogStore";
import { usePlayer, type PlayContext, type Repeat } from "@/stores/playerStore";
import { useLibrary } from "@/stores/libraryStore";
import { music } from "@/music/registry";
import { userData } from "@/music/userData";
import { AudioEngine } from "./AudioEngine";

/** A play counts toward history after this much listening (or half a short song). */
const COUNT_AFTER = 30;

interface SavedQueue {
  queue: string[];
  original: string[];
  context: PlayContext | null;
}
interface SavedState {
  index: number;
  position: number;
  shuffle: boolean;
  repeat: Repeat;
  volume: number;
  muted: boolean;
}

/** Restores the last session's queue and position, paused. */
export function restorePlayer(kv: Record<string, string>) {
  const parse = <T,>(key: string): T | null => {
    try {
      return kv[key] ? (JSON.parse(kv[key]) as T) : null;
    } catch {
      return null;
    }
  };
  const q = parse<SavedQueue>("player.queue");
  const st = parse<SavedState>("player.state");
  const { tracks, albums } = catalog();
  const known = (id: string) => !!tracks[id];

  if (st) usePlayer.setState({ shuffle: st.shuffle, repeat: st.repeat, volume: st.volume, muted: st.muted });

  if (q?.queue.length && st) {
    const current = q.queue[st.index];
    const queue = q.queue.filter(known);
    const original = q.original.filter(known);
    if (queue.length) {
      const index = Math.max(0, queue.indexOf(current));
      const position = queue[index] === current ? st.position : 0;
      usePlayer.setState({ queue, original, context: q.context, index, position, isPlaying: false });
      return;
    }
  }

  // First run: cue the first album so the player isn't empty.
  const first = Object.values(albums).find((a) => a.trackIds.length);
  if (first) usePlayer.setState({ queue: first.trackIds, original: first.trackIds, index: 0, position: 0, context: { type: "album", id: first.id, name: first.title } });
}

export function startPlayback() {
  let loadedId: string | undefined;
  let token = 0;
  let failures = 0;
  let listened = 0;
  let lastTime = 0;
  let counted = false;

  const current = () => {
    const s = usePlayer.getState();
    return s.queue[s.index];
  };

  const engine = new AudioEngine({
    time: (t) => {
      const delta = t - lastTime;
      lastTime = t;
      if (delta > 0 && delta < 1.5) listened += delta;
      const id = current();
      const duration = (id && catalog().tracks[id]?.duration) || 0;
      if (!counted && id && listened >= Math.min(COUNT_AFTER, duration ? duration / 2 : COUNT_AFTER)) {
        counted = true;
        failures = 0;
        useLibrary.getState().recordPlay(id, usePlayer.getState().context);
      }
      usePlayer.getState().setPosition(t);
    },
    duration: (d) => {
      const id = current();
      const t = id ? catalog().tracks[id] : undefined;
      if (t && Math.abs(t.duration - d) > 1) catalog().patchTrack(t.id, { duration: d });
    },
    ended: () => {
      counted = false;
      listened = 0;
      usePlayer.getState().next(true);
    },
    error: (message) => {
      const id = current();
      console.warn(`Couldn't play ${id}: ${message}`);
      failures += 1;
      // Skip unplayable songs, but stop if nothing in the queue plays.
      if (failures < usePlayer.getState().queue.length) setTimeout(() => usePlayer.getState().next(true), 250);
      else usePlayer.getState().setPlaying(false);
    },
    playing: (playing) => usePlayer.getState().setPlaying(playing),
  });

  async function load() {
    const s = usePlayer.getState();
    const id = s.queue[s.index];
    const mine = ++token;
    loadedId = id;
    listened = 0;
    lastTime = s.position;
    counted = false;
    if (!id) return engine.unload();
    try {
      const track = await music.getTrack(id);
      if (!track) throw new Error("This song is no longer available.");
      const source = await music.source(track);
      if (mine !== token) return;
      const now = usePlayer.getState();
      engine.load(source, { at: now.position, autoplay: now.isPlaying, duration: track.duration });
    } catch (e) {
      if (mine === token) engine.unload();
      if (mine === token) failures += 1;
      console.warn(e);
      if (mine === token && failures < s.queue.length && usePlayer.getState().isPlaying) setTimeout(() => usePlayer.getState().next(true), 250);
    }
  }

  const s0 = usePlayer.getState();
  engine.setVolume(s0.volume, s0.muted);
  void load();

  const unsubscribe = usePlayer.subscribe((s, prev) => {
    const id = s.queue[s.index];
    if (id !== loadedId) {
      void load();
    } else {
      if (s.seekNonce !== prev.seekNonce) {
        if (s.position < 1) {
          // Restarting the song (repeat one, previous) counts as a new play.
          listened = 0;
          counted = false;
        }
        lastTime = s.position;
        engine.seek(s.position);
      }
      if (s.isPlaying !== prev.isPlaying) {
        if (s.isPlaying) engine.play();
        else engine.pause();
      }
    }
    if (s.volume !== prev.volume || s.muted !== prev.muted) engine.setVolume(s.volume, s.muted);
  });

  const stopSaving = savePlayerState();
  const stopMedia = connectMediaSession();
  return () => {
    unsubscribe();
    stopSaving();
    stopMedia();
    engine.unload();
  };
}

/** Saves the queue when it changes, and the position every few seconds. */
function savePlayerState() {
  let queueTimer = 0;
  let stateDirty = false;
  const writeState = () => {
    const s = usePlayer.getState();
    stateDirty = false;
    const state: SavedState = { index: s.index, position: s.position, shuffle: s.shuffle, repeat: s.repeat, volume: s.volume, muted: s.muted };
    void userData.setValue("player.state", JSON.stringify(state)).catch(() => undefined);
  };
  const unsubscribe = usePlayer.subscribe((s, prev) => {
    if (s.queue !== prev.queue || s.original !== prev.original || s.context !== prev.context) {
      clearTimeout(queueTimer);
      queueTimer = window.setTimeout(() => {
        const q = usePlayer.getState();
        const saved: SavedQueue = { queue: q.queue, original: q.original, context: q.context };
        void userData.setValue("player.queue", JSON.stringify(saved)).catch(() => undefined);
        writeState();
      }, 600);
    }
    if (s.position !== prev.position) stateDirty = true;
    if (s.index !== prev.index || s.isPlaying !== prev.isPlaying || s.shuffle !== prev.shuffle || s.repeat !== prev.repeat || s.volume !== prev.volume || s.muted !== prev.muted || s.seekNonce !== prev.seekNonce) {
      writeState();
    }
  });
  const interval = window.setInterval(() => stateDirty && writeState(), 5000);
  const onHide = () => writeState();
  window.addEventListener("pagehide", onHide);
  return () => {
    unsubscribe();
    clearInterval(interval);
    clearTimeout(queueTimer);
    window.removeEventListener("pagehide", onHide);
  };
}

/** Windows media overlay, media keys and headset buttons. */
function connectMediaSession() {
  const session = typeof navigator !== "undefined" ? navigator.mediaSession : undefined;
  if (!session) return () => {};
  const p = () => usePlayer.getState();
  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ["play", () => p().setPlaying(true)],
    ["pause", () => p().setPlaying(false)],
    ["previoustrack", () => p().prev()],
    ["nexttrack", () => p().next()],
    ["seekto", (d) => d.seekTime !== undefined && p().seek(d.seekTime)],
  ];
  for (const [action, handler] of handlers) {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // Unsupported action.
    }
  }

  let shownId: string | undefined;
  const update = () => {
    const s = p();
    const id = s.queue[s.index];
    session.playbackState = id ? (s.isPlaying ? "playing" : "paused") : "none";
    if (id === shownId) return;
    shownId = id;
    const t = id ? catalog().tracks[id] : undefined;
    if (!t) {
      session.metadata = null;
      return;
    }
    const album = catalog().albums[t.albumId];
    session.metadata = new MediaMetadata({
      title: t.title,
      artist: catalog().artists[t.artistId]?.name ?? "",
      album: album?.title ?? "",
      artwork: album?.artwork ? [{ src: album.artwork, sizes: "640x640", type: "image/jpeg" }] : [],
    });
  };
  update();
  const unsubscribe = usePlayer.subscribe(update);
  return () => {
    unsubscribe();
    for (const [action] of handlers) {
      try {
        session.setActionHandler(action, null);
      } catch {
        // ignore
      }
    }
  };
}
