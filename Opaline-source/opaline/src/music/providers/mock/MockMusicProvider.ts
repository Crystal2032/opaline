// The fictional sample catalog, as a provider. Used by the browser preview,
// where there is no file system to scan. Tracks play on a simulated clock.

import type { AlbumDetail, ArtistDetail, MusicProvider, PlaybackSource, SearchResults } from "@/music/MusicProvider";
import type { Album, Artist, CatalogSnapshot, Playlist, Track } from "@/music/types";
import * as data from "./mockData";

export const mockId = {
  track: (id: string) => `mock:t:${id}`,
  album: (id: string) => `mock:al:${id}`,
  artist: (id: string) => `mock:ar:${id}`,
  playlist: (id: string) => `mock:pl:${id}`,
};
const raw = (id: string) => id.slice(id.indexOf(":", 5) + 1);

const toArtist = (a: data.Artist): Artist => ({ id: mockId.artist(a.id), name: a.name, palette: a.palette, genre: a.genre, monthlyListeners: a.monthlyListeners });

const toAlbum = (a: data.Album): Album => ({
  id: mockId.album(a.id),
  title: a.title,
  artistId: mockId.artist(a.artistId),
  trackIds: a.trackIds.map(mockId.track),
  palette: a.palette,
  motif: a.motif,
  year: a.year,
  released: a.released,
  genre: a.genre,
  label: a.label,
  format: a.format,
});

const toTrack = (t: data.Track): Track => ({
  id: mockId.track(t.id),
  title: t.title,
  artistId: mockId.artist(t.artistId),
  albumId: mockId.album(t.albumId),
  duration: t.duration,
  number: t.number,
  bpm: t.bpm,
  key: t.key,
  explicit: t.explicit,
  lyrics: t.lyrics,
  plays: t.plays,
  format: data.albumById[t.albumId].format,
  credits: data.credits(t.id),
});

const toPlaylist = (p: data.Playlist): Playlist => ({
  id: mockId.playlist(p.id),
  name: p.name,
  description: p.description,
  owner: p.owner,
  kind: p.kind,
  palette: p.palette,
  motif: p.motif,
  trackIds: p.trackIds.map(mockId.track),
  updated: p.updated,
});

export class MockMusicProvider implements MusicProvider {
  readonly id = "mock";
  readonly name = "Sample catalog";
  readonly ownsLibrary = false;

  async load(): Promise<CatalogSnapshot> {
    return {
      artists: data.artists.map(toArtist),
      albums: data.albums.map(toAlbum),
      tracks: Object.values(data.tracks).map(toTrack),
      // The listener's own playlists are seeded into user data instead.
      playlists: data.playlists.filter((p) => p.kind === "made-for-you" || p.kind === "mix").map(toPlaylist),
      genres: data.genres.map((g) => ({ ...g, id: `mock:genre:${g.id}` })),
    };
  }

  async search(query: string): Promise<SearchResults> {
    const q = query.toLowerCase();
    const has = (s: string) => s.toLowerCase().includes(q);
    const artistOf = (id: string) => data.artistById[id];
    return {
      tracks: Object.values(data.tracks)
        .filter((t) => has(t.title) || has(artistOf(t.artistId).name) || has(artistOf(t.artistId).genre))
        .map(toTrack),
      albums: data.albums.filter((a) => has(a.title) || has(artistOf(a.artistId).name) || has(a.genre)).map(toAlbum),
      artists: data.artists.filter((a) => has(a.name) || has(a.genre)).map(toArtist),
      playlists: data.playlists.filter((p) => p.kind !== "liked" && p.kind !== "user" && (has(p.name) || has(p.description))).map(toPlaylist),
    };
  }

  async getTrack(id: string) {
    const t = data.tracks[raw(id)];
    return t && toTrack(t);
  }

  async getAlbum(id: string): Promise<AlbumDetail | undefined> {
    const a = data.albumById[raw(id)];
    if (!a) return undefined;
    return { album: toAlbum(a), tracks: a.trackIds.map((t) => toTrack(data.tracks[t])), artist: toArtist(data.artistById[a.artistId]) };
  }

  async getArtist(id: string): Promise<ArtistDetail | undefined> {
    const a = data.artistById[raw(id)];
    if (!a) return undefined;
    const albums = data.albums.filter((x) => x.artistId === a.id);
    const topTracks = albums
      .flatMap((x) => x.trackIds.map((t) => data.tracks[t]))
      .sort((x, y) => y.plays - x.plays)
      .map(toTrack);
    return { artist: toArtist(a), albums: albums.map(toAlbum), topTracks };
  }

  async play(): Promise<PlaybackSource> {
    return { kind: "simulated" };
  }
}

/** The sample listener's saved music, used to seed the browser preview. */
export function sampleUserData() {
  const day = 86_400_000;
  const now = Date.now();
  const liked = [
    "afterglow-1", "pastel-hours-1", "velvet-weather-2", "rainy-line-7-4", "low-tide-fm-4", "honey-slowly-1",
    "linen-2", "soft-machines-3", "everything-is-porcelain-5", "nocturnes-for-glass-5", "paper-rivers-4", "salt-and-satellite-5",
  ];
  const saved = ["pastel-hours", "afterglow", "velvet-weather", "low-tide-fm", "rainy-line-7", "nocturnes-for-glass", "honey-slowly", "linen"];
  const playlists = data.playlists
    .filter((p) => p.kind === "user")
    .map((p, i) => ({
      id: i + 1,
      name: p.name,
      description: p.description,
      createdAt: now - (40 - i) * day,
      updatedAt: now - [2, 7, 21, 30][i % 4] * day,
      items: p.trackIds.map(mockId.track),
      added: p.trackIds.map((_, j) => now - (j * 3 + i) * day),
    }));
  // Recently played contexts, most recent first, a few hours apart.
  const history = data.recentlyPlayed.map((r, i) => {
    const isAlbum = r.type === "album";
    const source = isAlbum ? data.albumById[r.id] : data.playlistById[r.id];
    const userIndex = playlists.findIndex((p) => p.name === data.playlistById[r.id]?.name);
    const contextId = isAlbum ? mockId.album(r.id) : userIndex >= 0 ? `user:pl:${playlists[userIndex].id}` : mockId.playlist(r.id);
    return {
      trackId: mockId.track(source.trackIds[0]),
      playedAt: now - i * 3 * 3_600_000,
      contextType: isAlbum ? "album" : "playlist",
      contextId,
      contextName: "title" in source ? source.title : source.name,
    };
  });
  return {
    favorites: [
      ...liked.map((id, i) => ({ id: mockId.track(id), kind: "track", createdAt: now - i * 2 * day })),
      ...saved.map((id, i) => ({ id: mockId.album(id), kind: "album", createdAt: now - i * 5 * day })),
    ],
    playlists,
    history,
    playCounts: {} as Record<string, number>,
    kv: { recentSearches: JSON.stringify(["Mira Vale", "ambient for focus", "Saint Lumen", "Rainy Line 7"]) } as Record<string, string>,
  };
}
