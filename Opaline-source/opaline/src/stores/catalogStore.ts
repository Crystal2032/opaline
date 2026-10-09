import { create } from "zustand";
import type { Album, Artist, CatalogSnapshot, CoverSpec, Genre, Playlist, Track } from "@/music/types";

/**
 * Everything the UI can show, from every provider, keyed by global id.
 * Providers fill it through the registry; pages read from it.
 */
interface CatalogState {
  tracks: Record<string, Track>;
  albums: Record<string, Album>;
  artists: Record<string, Artist>;
  playlists: Record<string, Playlist>;
  genres: Record<string, Genre[]>; // by provider
  ready: boolean;
  merge: (snapshot: CatalogSnapshot, provider?: string) => void;
  /** Replaces everything a provider contributed (after a library rescan). */
  replace: (provider: string, snapshot: CatalogSnapshot) => void;
  patchTrack: (id: string, patch: Partial<Track>) => void;
  setReady: () => void;
}

const byId = <T extends { id: string }>(items: T[] = []) => Object.fromEntries(items.map((i) => [i.id, i])) as Record<string, T>;

const without = <T,>(map: Record<string, T>, provider: string) => {
  const prefix = `${provider}:`;
  return Object.fromEntries(Object.entries(map).filter(([id]) => !id.startsWith(prefix))) as Record<string, T>;
};

export const useCatalog = create<CatalogState>()((set) => ({
  tracks: {},
  albums: {},
  artists: {},
  playlists: {},
  genres: {},
  ready: false,

  merge: (s, provider) =>
    set((c) => ({
      tracks: s.tracks?.length ? { ...c.tracks, ...byId(s.tracks) } : c.tracks,
      albums: s.albums?.length ? { ...c.albums, ...byId(s.albums) } : c.albums,
      artists: s.artists?.length ? { ...c.artists, ...byId(s.artists) } : c.artists,
      playlists: s.playlists?.length ? { ...c.playlists, ...byId(s.playlists) } : c.playlists,
      genres: provider && s.genres ? { ...c.genres, [provider]: s.genres } : c.genres,
    })),

  replace: (provider, s) =>
    set((c) => ({
      tracks: { ...without(c.tracks, provider), ...byId(s.tracks) },
      albums: { ...without(c.albums, provider), ...byId(s.albums) },
      artists: { ...without(c.artists, provider), ...byId(s.artists) },
      playlists: { ...without(c.playlists, provider), ...byId(s.playlists) },
      genres: { ...c.genres, [provider]: s.genres ?? [] },
    })),

  patchTrack: (id, patch) =>
    set((c) => {
      const t = c.tracks[id];
      return t ? { tracks: { ...c.tracks, [id]: { ...t, ...patch } } } : {};
    }),

  setReady: () => set({ ready: true }),
}));

export const catalog = () => useCatalog.getState();

/** Provider id of a global id ("local:t:42" → "local"). */
export const providerOf = (id: string) => id.slice(0, id.indexOf(":"));

export const artistName = (id: string | undefined) => (id && catalog().artists[id]?.name) || "Unknown Artist";

export const totalDuration = (ids: string[]) => {
  const { tracks } = catalog();
  return ids.reduce((sum, id) => sum + (tracks[id]?.duration ?? 0), 0);
};

// ---------------------------------------------------------------------------
// Artwork

export const coverForAlbum = (a: Album): CoverSpec => ({
  key: `album:${a.id}:${a.artwork ?? ""}`,
  palette: a.palette,
  motif: a.motif,
  image: a.artwork,
  title: a.title,
  subtitle: artistName(a.artistId),
});

/** Playlists without their own image borrow the cover of their first album. */
export const coverForPlaylist = (p: Playlist): CoverSpec => {
  const first = p.trackIds.length ? catalog().albums[catalog().tracks[p.trackIds[0]]?.albumId ?? ""] : undefined;
  const image = p.artwork ?? (p.kind === "user" ? first?.artwork : undefined);
  return {
    key: `playlist:${p.id}:${image ?? ""}`,
    palette: p.palette,
    motif: p.motif,
    image,
    title: p.kind === "mix" ? undefined : p.name,
  };
};

export const coverForArtist = (a: Pick<Artist, "id" | "name" | "palette" | "artwork">): CoverSpec => ({
  key: `artist:${a.id}:${a.artwork ?? ""}`,
  palette: a.palette,
  motif: "portrait",
  image: a.artwork,
  title: a.name,
});
