// The contract between the UI and a music source. The UI never talks to a
// provider directly: it goes through the registry (src/music/registry.ts),
// which routes each id to its provider and merges results into the catalog.
//
// To add a source (Spotify, Apple Music, SoundCloud): implement this
// interface, give it a unique `id`, and register it at startup. Nothing in the
// UI needs to change.

import type { Album, Artist, CatalogSnapshot, Playlist, Track } from "./types";

/** How the audio engine should play a track. */
export type PlaybackSource =
  /** A URL the web audio element can stream (local file, HTTP stream). */
  | { kind: "url"; url: string }
  /** No audio available: the engine runs a clock (sample catalog). */
  | { kind: "simulated" };

export interface SearchResults {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
}

export interface AlbumDetail {
  album: Album;
  tracks: Track[];
  artist?: Artist;
}

export interface ArtistDetail {
  artist: Artist;
  albums: Album[];
  /** The artist's most notable songs, best first. */
  topTracks: Track[];
}

export interface MusicProvider {
  /** Id prefix this provider owns, e.g. "local" for "local:t:42". */
  readonly id: string;
  /** Shown to the listener, e.g. "This PC". */
  readonly name: string;
  /**
   * True when the provider is the listener's own collection, so its albums,
   * artists and songs belong in Library without being saved first.
   */
  readonly ownsLibrary: boolean;

  /** Entities to show up front (a local library, editorial playlists). */
  load?(): Promise<CatalogSnapshot>;

  search(query: string): Promise<SearchResults>;
  getTrack(id: string): Promise<Track | undefined>;
  getAlbum(id: string): Promise<AlbumDetail | undefined>;
  getArtist(id: string): Promise<ArtistDetail | undefined>;
  getPlaylist?(id: string): Promise<{ playlist: Playlist; tracks: Track[] } | undefined>;

  /** Resolves what the audio engine should play for a track. */
  play(track: Track): Promise<PlaybackSource>;
}
