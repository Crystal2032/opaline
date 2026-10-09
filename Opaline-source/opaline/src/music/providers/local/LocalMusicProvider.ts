// Music files on this PC, scanned into SQLite by the Rust side
// (src-tauri/src/library). The whole library is loaded once and kept in
// memory; search runs in SQLite.

import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type { AlbumDetail, ArtistDetail, MusicProvider, PlaybackSource, SearchResults } from "@/music/MusicProvider";
import type { Album, Artist, CatalogSnapshot, Credit, Genre, Palette, Playlist, Track } from "@/music/types";
import { formatAudio, motifFor, paletteFor, seeded } from "@/music/format";

interface RawArtist {
  id: number;
  name: string;
}
interface RawAlbum {
  id: number;
  title: string;
  artistId: number;
  year: number | null;
  genre: string | null;
  cover: string | null;
  palette: string | null;
}
interface RawTrack {
  id: number;
  path: string;
  title: string;
  artistId: number;
  albumId: number;
  trackNo: number | null;
  discNo: number | null;
  year: number | null;
  genre: string | null;
  duration: number;
  codec: string | null;
  sampleRate: number | null;
  bitDepth: number | null;
  bitrate: number | null;
  bpm: number | null;
  musicKey: string | null;
  composer: string | null;
  addedAt: number;
}
interface RawSnapshot {
  artists: RawArtist[];
  albums: RawAlbum[];
  tracks: RawTrack[];
  coversDir: string;
}
interface RawHits {
  tracks: number[];
  albums: number[];
  artists: number[];
}

const T = (id: number) => `local:t:${id}`;
const AL = (id: number) => `local:al:${id}`;
const AR = (id: number) => `local:ar:${id}`;
const num = (id: string) => Number(id.slice(id.lastIndexOf(":") + 1));

const toPalette = (raw: string | null, seed: string): Palette => {
  const parts = raw?.split(",");
  return parts?.length === 3 ? (parts as Palette) : paletteFor(seed);
};

/** Most common value, ignoring empties. */
function mode(values: (string | null | undefined)[]) {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: string | undefined;
  let max = 0;
  for (const [v, n] of counts) if (n > max) [best, max] = [v, n];
  return best;
}

export class LocalMusicProvider implements MusicProvider {
  readonly id = "local";
  readonly name = "This PC";
  readonly ownsLibrary = true;

  private tracks = new Map<string, Track>();
  private albums = new Map<string, Album>();
  private artists = new Map<string, Artist>();
  private paths = new Map<string, string>();

  async load(): Promise<CatalogSnapshot> {
    const raw = await invoke<RawSnapshot>("library_snapshot");
    const sep = raw.coversDir.includes("\\") ? "\\" : "/";
    const coverUrl = (hash: string | null) => (hash ? convertFileSrc(`${raw.coversDir}${sep}${hash}.jpg`) : undefined);
    const artistNames = new Map(raw.artists.map((a) => [a.id, a.name]));

    this.tracks.clear();
    this.albums.clear();
    this.artists.clear();
    this.paths.clear();

    const albumTracks = new Map<number, RawTrack[]>();
    for (const t of raw.tracks) {
      const list = albumTracks.get(t.albumId);
      if (list) list.push(t);
      else albumTracks.set(t.albumId, [t]);
    }

    for (const a of raw.albums) {
      const tracks = albumTracks.get(a.id) ?? [];
      const first = tracks[0];
      const id = AL(a.id);
      this.albums.set(id, {
        id,
        title: a.title,
        artistId: AR(a.artistId),
        trackIds: tracks.map((t) => T(t.id)),
        palette: toPalette(a.palette, id),
        motif: motifFor(id),
        artwork: coverUrl(a.cover),
        year: a.year ?? undefined,
        released: a.year ? String(a.year) : undefined,
        genre: a.genre ?? undefined,
        format: first ? formatAudio(first.codec, first.sampleRate, first.bitDepth, first.bitrate) : undefined,
        addedAt: tracks.reduce((min, t) => Math.min(min, t.addedAt), Infinity),
      });
    }

    for (const t of raw.tracks) {
      const id = T(t.id);
      this.paths.set(id, t.path);
      const album = this.albums.get(AL(t.albumId));
      const credits: Credit[] = [{ role: "Performed by", names: [artistNames.get(t.artistId) ?? "Unknown Artist"] }];
      if (t.composer) credits.push({ role: "Written by", names: t.composer.split(/\s*[;,/]\s*/) });
      if (album && album.artistId !== AR(t.artistId)) credits.push({ role: "Album artist", names: [artistNames.get(num(album.artistId)) ?? ""] });
      if (t.genre) credits.push({ role: "Genre", names: [t.genre] });
      credits.push({ role: "File", names: [t.path] });
      this.tracks.set(id, {
        id,
        title: t.title,
        artistId: AR(t.artistId),
        albumId: AL(t.albumId),
        duration: t.duration,
        number: t.trackNo ?? undefined,
        disc: t.discNo ?? undefined,
        year: t.year ?? undefined,
        genre: t.genre ?? undefined,
        bpm: t.bpm ?? undefined,
        key: t.musicKey ?? undefined,
        format: formatAudio(t.codec, t.sampleRate, t.bitDepth, t.bitrate),
        credits,
        addedAt: t.addedAt,
      });
    }

    // Artists: genre and picture borrowed from their music.
    const artistTracks = new Map<string, Track[]>();
    for (const t of this.tracks.values()) {
      const list = artistTracks.get(t.artistId);
      if (list) list.push(t);
      else artistTracks.set(t.artistId, [t]);
    }
    const artistAlbums = new Map<string, Album[]>();
    for (const a of this.albums.values()) {
      const list = artistAlbums.get(a.artistId);
      if (list) list.push(a);
      else artistAlbums.set(a.artistId, [a]);
    }
    for (const a of raw.artists) {
      const id = AR(a.id);
      const own = artistAlbums.get(id) ?? [];
      const songs = artistTracks.get(id) ?? [];
      const pictured = own.find((x) => x.artwork) ?? (songs[0] ? this.albums.get(songs[0].albumId) : undefined);
      this.artists.set(id, {
        id,
        name: a.name,
        palette: pictured?.palette ?? paletteFor(id),
        artwork: pictured?.artwork,
        genre: mode(songs.map((s) => s.genre)) ?? mode(own.map((x) => x.genre)),
      });
    }

    const { mixes, genres } = this.buildMixes();
    return { tracks: [...this.tracks.values()], albums: [...this.albums.values()], artists: [...this.artists.values()], playlists: mixes, genres };
  }

  /** One mix per leading genre, drawn from the whole library. */
  private buildMixes(): { mixes: Playlist[]; genres: Genre[] } {
    const byGenre = new Map<string, Track[]>();
    for (const t of this.tracks.values()) {
      if (!t.genre) continue;
      for (const g of t.genre.split(/\s*[;/]\s*/)) {
        const list = byGenre.get(g);
        if (list) list.push(t);
        else byGenre.set(g, [t]);
      }
    }
    const ranked = [...byGenre.entries()].filter(([, ts]) => ts.length >= 3).sort((a, b) => b[1].length - a[1].length);

    const genres: Genre[] = ranked.slice(0, 8).map(([name, ts]) => {
      const album = this.albums.get(mode(ts.map((t) => t.albumId)) ?? "");
      return { id: `local:genre:${name}`, name, palette: album?.palette ?? paletteFor(name), motif: album?.motif ?? motifFor(name) };
    });

    const mixes = ranked.slice(0, 4).map(([name, ts]): Playlist => {
      const rand = seeded(`mix:${name}`);
      const order = [...ts].sort(() => rand() - 0.5).slice(0, 60);
      const counts = new Map<string, number>();
      for (const t of ts) counts.set(t.artistId, (counts.get(t.artistId) ?? 0) + 1);
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => this.artists.get(id)?.name ?? "");
      const album = this.albums.get(mode(ts.map((t) => t.albumId)) ?? "");
      return {
        id: `local:mix:${name}`,
        name: `${name} Mix`,
        description: counts.size > 3 ? `${top.join(", ")} and more` : top.join(", "),
        owner: "Opaline",
        kind: "mix",
        palette: album?.palette ?? paletteFor(name),
        motif: album?.motif ?? motifFor(name),
        trackIds: order.map((t) => t.id),
      };
    });
    return { mixes, genres };
  }

  async search(query: string): Promise<SearchResults> {
    const hits = await invoke<RawHits>("library_search", { query });
    const pick = <V,>(map: Map<string, V>, ids: number[], toId: (n: number) => string) => ids.map((n) => map.get(toId(n))).filter((v): v is V => !!v);
    return { tracks: pick(this.tracks, hits.tracks, T), albums: pick(this.albums, hits.albums, AL), artists: pick(this.artists, hits.artists, AR), playlists: [] };
  }

  async getTrack(id: string) {
    return this.tracks.get(id);
  }

  async getAlbum(id: string): Promise<AlbumDetail | undefined> {
    const album = this.albums.get(id);
    if (!album) return undefined;
    return { album, tracks: album.trackIds.map((t) => this.tracks.get(t)!).filter(Boolean), artist: this.artists.get(album.artistId) };
  }

  async getArtist(id: string): Promise<ArtistDetail | undefined> {
    const artist = this.artists.get(id);
    if (!artist) return undefined;
    const albums = [...this.albums.values()].filter((a) => a.artistId === id).sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    const topTracks = [...this.tracks.values()].filter((t) => t.artistId === id);
    return { artist, albums, topTracks };
  }

  async play(track: Track): Promise<PlaybackSource> {
    const path = this.paths.get(track.id);
    if (!path) throw new Error("This song is no longer in your library.");
    return { kind: "url", url: convertFileSrc(path) };
  }
}

// ---------------------------------------------------------------------------
// Library management (folders and scanning). Local-only, used by Settings and
// the first-run screen.

export interface MusicFolder {
  id: number;
  path: string;
  trackCount: number;
  available: boolean;
}

export interface ScanProgress {
  phase: "discovering" | "reading" | "finishing" | "done" | "failed";
  done: number;
  total: number;
  added: number;
  updated: number;
  removed: number;
  current: string | null;
  error: string | null;
}

export const localLibrary = {
  folders: () => invoke<MusicFolder[]>("library_folders"),
  pickFolders: () => invoke<MusicFolder[]>("library_pick_folders"),
  addFolders: (paths: string[]) => invoke<MusicFolder[]>("library_add_folders", { paths }),
  removeFolder: (id: number) => invoke<MusicFolder[]>("library_remove_folder", { id }),
  scan: () => invoke<boolean>("library_scan"),
  async onScan(cb: (p: ScanProgress) => void) {
    const { listen } = await import("@tauri-apps/api/event");
    return listen<ScanProgress>("library://scan", (e) => cb(e.payload));
  },
};
