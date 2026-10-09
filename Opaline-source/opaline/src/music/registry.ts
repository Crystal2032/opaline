// Routes every request to the provider that owns the id, and merges what
// comes back into the catalog so the UI can render it by id.

import { catalog, providerOf } from "@/stores/catalogStore";
import type { AlbumDetail, ArtistDetail, MusicProvider, PlaybackSource, SearchResults } from "./MusicProvider";
import type { Playlist, Track } from "./types";

const providers = new Map<string, MusicProvider>();

export function registerProvider(provider: MusicProvider) {
  providers.set(provider.id, provider);
}

export const getProvider = (id: string) => providers.get(providerOf(id)) ?? providers.get(id);
export const allProviders = () => [...providers.values()];
export const libraryProviders = () => allProviders().filter((p) => p.ownsLibrary);

const empty: SearchResults = { tracks: [], albums: [], artists: [], playlists: [] };

export const music = {
  /** Loads each provider's up-front content into the catalog. */
  async loadAll() {
    await Promise.all(
      allProviders().map(async (p) => {
        if (!p.load) return;
        try {
          catalog().replace(p.id, await p.load());
        } catch (e) {
          console.warn(`Couldn't load ${p.name}`, e);
        }
      }),
    );
    catalog().setReady();
  },

  async reload(providerId: string) {
    const p = providers.get(providerId);
    if (p?.load) catalog().replace(p.id, await p.load());
  },

  /** Searches every provider; results are merged into the catalog. */
  async search(query: string): Promise<SearchResults> {
    const results = await Promise.all(allProviders().map((p) => p.search(query).catch(() => empty)));
    const merged: SearchResults = {
      tracks: results.flatMap((r) => r.tracks),
      albums: results.flatMap((r) => r.albums),
      artists: results.flatMap((r) => r.artists),
      playlists: results.flatMap((r) => r.playlists),
    };
    catalog().merge(merged);
    return merged;
  },

  async getTrack(id: string): Promise<Track | undefined> {
    const hit = catalog().tracks[id];
    if (hit) return hit;
    const track = await getProvider(id)?.getTrack(id);
    if (track) catalog().merge({ tracks: [track] });
    return track;
  },

  async getAlbum(id: string): Promise<AlbumDetail | undefined> {
    const detail = await getProvider(id)?.getAlbum(id);
    if (detail) catalog().merge({ albums: [detail.album], tracks: detail.tracks, artists: detail.artist ? [detail.artist] : [] });
    return detail;
  },

  async getArtist(id: string): Promise<ArtistDetail | undefined> {
    const detail = await getProvider(id)?.getArtist(id);
    if (detail) catalog().merge({ artists: [detail.artist], albums: detail.albums, tracks: detail.topTracks });
    return detail;
  },

  async getPlaylist(id: string): Promise<Playlist | undefined> {
    const detail = await getProvider(id)?.getPlaylist?.(id);
    if (detail) catalog().merge({ playlists: [detail.playlist], tracks: detail.tracks });
    return detail?.playlist;
  },

  async source(track: Track): Promise<PlaybackSource> {
    const provider = getProvider(track.id);
    if (!provider) throw new Error(`No provider for ${track.id}`);
    return provider.play(track);
  },
};
