import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { userData, type HistoryEntry, type StoredPlaylist } from "@/music/userData";
import { motifFor, paletteFor } from "@/music/format";
import type { Playlist } from "@/music/types";
import { isTauri } from "@/services/window";
import type { PlayContext } from "./playerStore";

/** Liked Songs is a playlist of its own, with this id. */
export const LIKED_ID = "liked";
const playlistKey = (n: number) => `user:pl:${n}`;
const storeKey = (id: string) => Number(id.slice("user:pl:".length));

interface LibraryState {
  hydrated: boolean;
  profileName: string;
  liked: string[]; // newest first
  likedAt: Record<string, number>;
  savedAlbums: string[];
  playlists: Playlist[];
  history: HistoryEntry[];
  playCounts: Record<string, number>;
  recentSearches: string[];
  /** Saved key-value settings from the last session (player state). */
  kv: Record<string, string>;

  hydrate: () => Promise<void>;
  toggleLike: (trackId: string) => void;
  toggleSaveAlbum: (albumId: string) => void;
  addRecentSearch: (q: string) => void;
  createPlaylist: (name?: string, items?: string[]) => Promise<string>;
  renamePlaylist: (id: string, name: string, description?: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, trackIds: string[]) => void;
  removeFromPlaylist: (id: string, index: number) => void;
  recordPlay: (trackId: string, context: PlayContext | null) => void;
}

function toPlaylist(p: StoredPlaylist, owner: string): Playlist {
  const id = playlistKey(p.id);
  return {
    id,
    name: p.name,
    description: p.description,
    owner,
    kind: "user",
    palette: paletteFor(id),
    motif: motifFor(id),
    trackIds: p.items,
    updated: p.updatedAt,
    addedAt: Object.fromEntries(p.items.map((t, i) => [t, p.added[i] ?? p.updatedAt])),
  };
}

/** Fire-and-forget write; failures are logged, the UI keeps its state. */
const persist = (job: Promise<unknown>) => void job.catch((e) => console.warn("Couldn't save", e));

export const useLibrary = create<LibraryState>()((set, get) => ({
  hydrated: false,
  profileName: "",
  liked: [],
  likedAt: {},
  savedAlbums: [],
  playlists: [],
  history: [],
  playCounts: {},
  recentSearches: [],
  kv: {},

  hydrate: async () => {
    const [data, name] = await Promise.all([
      userData.load(),
      isTauri() ? invoke<string>("system_user_name").catch(() => "") : Promise.resolve("Mia"),
    ]);
    const tracks = data.favorites.filter((f) => f.kind === "track");
    let recentSearches: string[] = [];
    try {
      recentSearches = JSON.parse(data.kv.recentSearches ?? "[]");
    } catch {
      recentSearches = [];
    }
    set({
      hydrated: true,
      profileName: name,
      liked: tracks.map((f) => f.id),
      likedAt: Object.fromEntries(tracks.map((f) => [f.id, f.createdAt])),
      savedAlbums: data.favorites.filter((f) => f.kind === "album").map((f) => f.id),
      playlists: data.playlists.map((p) => toPlaylist(p, name || "You")),
      history: data.history,
      playCounts: data.playCounts,
      recentSearches,
      kv: data.kv,
    });
  },

  toggleLike: (id) => {
    const on = !get().liked.includes(id);
    set((s) => ({
      liked: on ? [id, ...s.liked] : s.liked.filter((x) => x !== id),
      likedAt: on ? { ...s.likedAt, [id]: Date.now() } : s.likedAt,
    }));
    persist(userData.setFavorite(id, "track", on));
  },

  toggleSaveAlbum: (id) => {
    const on = !get().savedAlbums.includes(id);
    set((s) => ({ savedAlbums: on ? [id, ...s.savedAlbums] : s.savedAlbums.filter((x) => x !== id) }));
    persist(userData.setFavorite(id, "album", on));
  },

  addRecentSearch: (q) => {
    const recentSearches = [q, ...get().recentSearches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    set({ recentSearches });
    persist(userData.setValue("recentSearches", JSON.stringify(recentSearches)));
  },

  createPlaylist: async (name, items = []) => {
    const taken = new Set(get().playlists.map((p) => p.name));
    let n = get().playlists.length + 1;
    while (!name && taken.has(`My Playlist #${n}`)) n++;
    const stored = await userData.createPlaylist(name ?? `My Playlist #${n}`, "", items);
    const playlist = toPlaylist(stored, get().profileName || "You");
    set((s) => ({ playlists: [...s.playlists, playlist] }));
    return playlist.id;
  },

  renamePlaylist: (id, name, description) => {
    const p = get().playlists.find((x) => x.id === id);
    if (!p) return;
    const next = { ...p, name, description: description ?? p.description, updated: Date.now() };
    set((s) => ({ playlists: s.playlists.map((x) => (x.id === id ? next : x)) }));
    persist(userData.updatePlaylist(storeKey(id), next.name, next.description));
  },

  deletePlaylist: (id) => {
    set((s) => ({ playlists: s.playlists.filter((x) => x.id !== id) }));
    persist(userData.deletePlaylist(storeKey(id)));
  },

  addToPlaylist: (id, trackIds) => {
    const p = get().playlists.find((x) => x.id === id);
    if (!p) return;
    const now = Date.now();
    const fresh = trackIds.filter((t) => !p.trackIds.includes(t));
    if (!fresh.length) return;
    const items = [...p.trackIds, ...fresh];
    const addedAt = { ...p.addedAt, ...Object.fromEntries(fresh.map((t) => [t, now])) };
    set((s) => ({ playlists: s.playlists.map((x) => (x.id === id ? { ...x, trackIds: items, addedAt, updated: now } : x)) }));
    persist(userData.setPlaylistItems(storeKey(id), items));
  },

  removeFromPlaylist: (id, index) => {
    const p = get().playlists.find((x) => x.id === id);
    if (!p) return;
    const items = p.trackIds.filter((_, i) => i !== index);
    set((s) => ({ playlists: s.playlists.map((x) => (x.id === id ? { ...x, trackIds: items, updated: Date.now() } : x)) }));
    persist(userData.setPlaylistItems(storeKey(id), items));
  },

  recordPlay: (trackId, context) => {
    const entry: HistoryEntry = {
      trackId,
      playedAt: Date.now(),
      contextType: context?.type ?? null,
      contextId: context?.id ?? null,
      contextName: context?.name ?? null,
    };
    set((s) => ({
      history: [entry, ...s.history].slice(0, 500),
      playCounts: { ...s.playCounts, [trackId]: (s.playCounts[trackId] ?? 0) + 1 },
    }));
    persist(userData.addHistory({ trackId, contextType: entry.contextType, contextId: entry.contextId, contextName: entry.contextName }));
  },
}));

export const isUserPlaylist = (id: string) => id.startsWith("user:pl:");
