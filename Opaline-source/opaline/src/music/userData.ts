// The listener's own data: favorites, playlists, play history and player
// state. Stored in SQLite by the desktop app and in localStorage by the
// browser preview. Keys are global item ids, so data from any provider fits.

import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "@/services/window";
import { sampleUserData } from "./providers/mock/MockMusicProvider";

export type FavoriteKind = "track" | "album" | "artist" | "playlist";

export interface Favorite {
  id: string;
  kind: FavoriteKind | string;
  createdAt: number;
}

export interface StoredPlaylist {
  id: number;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  items: string[];
  added: number[];
}

export interface HistoryEntry {
  trackId: string;
  playedAt: number;
  contextType: string | null;
  contextId: string | null;
  contextName: string | null;
}

export interface UserDataSnapshot {
  favorites: Favorite[];
  playlists: StoredPlaylist[];
  history: HistoryEntry[];
  playCounts: Record<string, number>;
  kv: Record<string, string>;
}

export interface UserDataRepository {
  load(): Promise<UserDataSnapshot>;
  setFavorite(id: string, kind: string, on: boolean): Promise<void>;
  createPlaylist(name: string, description: string, items: string[]): Promise<StoredPlaylist>;
  updatePlaylist(id: number, name: string, description: string): Promise<void>;
  deletePlaylist(id: number): Promise<void>;
  setPlaylistItems(id: number, items: string[]): Promise<void>;
  addHistory(entry: Omit<HistoryEntry, "playedAt">): Promise<void>;
  setValue(key: string, value: string): Promise<void>;
}

class SqliteUserData implements UserDataRepository {
  load = () => invoke<UserDataSnapshot>("user_data");
  setFavorite = (id: string, kind: string, on: boolean) => invoke<void>("favorite_set", { id, kind, on });
  createPlaylist = (name: string, description: string, items: string[]) => invoke<StoredPlaylist>("playlist_create", { name, description, items });
  updatePlaylist = (id: number, name: string, description: string) => invoke<void>("playlist_update", { id, name, description });
  deletePlaylist = (id: number) => invoke<void>("playlist_delete", { id });
  setPlaylistItems = (id: number, items: string[]) => invoke<void>("playlist_set_items", { id, items });
  addHistory = (e: Omit<HistoryEntry, "playedAt">) => invoke<void>("history_add", { ...e });
  setValue = (key: string, value: string) => invoke<void>("kv_set", { key, value });
}

/** Browser preview: one JSON document in localStorage, seeded with sample data. */
class LocalStorageUserData implements UserDataRepository {
  private static KEY = "opaline.userdata.v2";
  private data: UserDataSnapshot;

  constructor() {
    let stored: UserDataSnapshot | null = null;
    try {
      const raw = localStorage.getItem(LocalStorageUserData.KEY);
      stored = raw ? (JSON.parse(raw) as UserDataSnapshot) : null;
    } catch {
      stored = null;
    }
    this.data = stored ?? sampleUserData();
  }

  private save() {
    try {
      localStorage.setItem(LocalStorageUserData.KEY, JSON.stringify(this.data));
    } catch {
      // Storage can be unavailable (private window); the session still works.
    }
  }

  async load() {
    return structuredClone(this.data);
  }
  async setFavorite(id: string, kind: string, on: boolean) {
    this.data.favorites = this.data.favorites.filter((f) => f.id !== id);
    if (on) this.data.favorites.unshift({ id, kind, createdAt: Date.now() });
    this.save();
  }
  async createPlaylist(name: string, description: string, items: string[]) {
    const now = Date.now();
    const p: StoredPlaylist = {
      id: Math.max(0, ...this.data.playlists.map((x) => x.id)) + 1,
      name,
      description,
      createdAt: now,
      updatedAt: now,
      items,
      added: items.map(() => now),
    };
    this.data.playlists.push(p);
    this.save();
    return structuredClone(p);
  }
  async updatePlaylist(id: number, name: string, description: string) {
    const p = this.data.playlists.find((x) => x.id === id);
    if (p) Object.assign(p, { name, description, updatedAt: Date.now() });
    this.save();
  }
  async deletePlaylist(id: number) {
    this.data.playlists = this.data.playlists.filter((x) => x.id !== id);
    this.save();
  }
  async setPlaylistItems(id: number, items: string[]) {
    const p = this.data.playlists.find((x) => x.id === id);
    if (!p) return;
    const now = Date.now();
    const added = new Map(p.items.map((t, i) => [t, p.added[i]]));
    Object.assign(p, { items, added: items.map((t) => added.get(t) ?? now), updatedAt: now });
    this.save();
  }
  async addHistory(e: Omit<HistoryEntry, "playedAt">) {
    this.data.history = [{ ...e, playedAt: Date.now() }, ...this.data.history].slice(0, 500);
    this.data.playCounts[e.trackId] = (this.data.playCounts[e.trackId] ?? 0) + 1;
    this.save();
  }
  async setValue(key: string, value: string) {
    this.data.kv[key] = value;
    this.save();
  }
}

export const userData: UserDataRepository = isTauri() ? new SqliteUserData() : new LocalStorageUserData();
