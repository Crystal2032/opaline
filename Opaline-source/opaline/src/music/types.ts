// Provider-neutral music model. The UI only ever sees these shapes.
//
// Every id is global and starts with the id of the provider that owns it:
// "local:t:42", "mock:al:afterglow", later "spotify:track:…". User-owned
// collections (playlists, Liked Songs) use the "user" prefix.

export type Palette = [string, string, string];
export type Motif = "haze" | "horizon" | "bloom" | "fold" | "type" | "blinds" | "portrait";

export interface LyricLine {
  at: number; // seconds
  text: string;
}

export interface Credit {
  role: string;
  names: string[];
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  albumId: string;
  duration: number; // seconds; 0 when unknown until playback starts
  number?: number;
  disc?: number;
  year?: number;
  genre?: string;
  bpm?: number;
  key?: string;
  explicit?: boolean;
  /** Audio format, e.g. "FLAC · 24-bit / 96 kHz". */
  format?: string;
  lyrics?: LyricLine[];
  credits?: Credit[];
  /** Popularity reported by the provider (streaming services). */
  plays?: number;
  /** When the song entered the listener's library (ms). */
  addedAt?: number;
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  trackIds: string[];
  palette: Palette;
  motif: Motif;
  /** Cover image URL. Without one, artwork is generated from the palette. */
  artwork?: string;
  year?: number;
  released?: string;
  genre?: string;
  label?: string;
  format?: string;
  addedAt?: number;
}

export interface Artist {
  id: string;
  name: string;
  palette: Palette;
  artwork?: string;
  genre?: string;
  monthlyListeners?: number;
}

export type PlaylistKind = "user" | "made-for-you" | "mix" | "liked";

export interface Playlist {
  id: string;
  name: string;
  description: string;
  owner: string;
  kind: PlaylistKind;
  palette: Palette;
  motif: Motif;
  trackIds: string[];
  artwork?: string;
  /** Relative label ("Monday") or a timestamp in ms. */
  updated?: string | number;
  /** When each track was added, by track id (ms). */
  addedAt?: Record<string, number>;
}

/** A batch of entities a provider hands to the catalog. */
export interface CatalogSnapshot {
  tracks?: Track[];
  albums?: Album[];
  artists?: Artist[];
  playlists?: Playlist[];
  /** Genres worth browsing, in display order. */
  genres?: Genre[];
}

export interface Genre {
  id: string;
  name: string;
  palette: Palette;
  motif: Motif;
}

/** Artwork request for <Artwork>: an image when there is one, generated otherwise. */
export interface CoverSpec {
  key: string;
  palette: Palette;
  motif: Motif;
  image?: string;
  title?: string;
  subtitle?: string;
}
