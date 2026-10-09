// React hooks the pages use to read music. They read the catalog, and ask
// the owning provider for anything not loaded yet.

import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { catalog, coverForAlbum, coverForArtist, coverForPlaylist, providerOf, useCatalog } from "@/stores/catalogStore";
import { LIKED_ID, useLibrary } from "@/stores/libraryStore";
import { usePlayer, type PlayContext } from "@/stores/playerStore";
import { compactNumber, seeded } from "./format";
import { libraryProviders, music } from "./registry";
import type { Album, CoverSpec, Genre, Playlist, Track } from "./types";

function useFetchOnMiss(id: string | undefined, present: boolean, fetch: (id: string) => Promise<unknown>) {
  const ready = useCatalog((c) => c.ready);
  useEffect(() => {
    if (id && ready && !present) void fetch(id).catch(() => undefined);
  }, [id, ready, present, fetch]);
}

export function useTrack(id: string | undefined): Track | undefined {
  const t = useCatalog((c) => (id ? c.tracks[id] : undefined));
  useFetchOnMiss(id, !!t, music.getTrack);
  return t;
}

export function useAlbum(id: string): Album | undefined {
  const a = useCatalog((c) => c.albums[id]);
  useFetchOnMiss(id, !!a, music.getAlbum);
  return a;
}

export function useArtist(id: string) {
  const a = useCatalog((c) => c.artists[id]);
  useFetchOnMiss(id, !!a, music.getArtist);
  return a;
}

/** Albums by an artist, newest first, plus albums where they appear. */
export function useArtistAlbums(artistId: string) {
  const albums = useCatalog((c) => c.albums);
  const tracks = useCatalog((c) => c.tracks);
  return useMemo(() => {
    const own = Object.values(albums).filter((a) => a.artistId === artistId);
    const ownIds = new Set(own.map((a) => a.id));
    const appearsOn = new Set<string>();
    for (const t of Object.values(tracks)) if (t.artistId === artistId && !ownIds.has(t.albumId) && albums[t.albumId]) appearsOn.add(t.albumId);
    const byYear = (a: Album, b: Album) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title);
    return { own: own.sort(byYear), appearsOn: [...appearsOn].map((id) => albums[id]).sort(byYear) };
  }, [albums, tracks, artistId]);
}

/** An artist's songs, most played first (by you, then by everyone). */
export function useArtistTracks(artistId: string) {
  const tracks = useCatalog((c) => c.tracks);
  const counts = useLibrary((s) => s.playCounts);
  return useMemo(
    () =>
      Object.values(tracks)
        .filter((t) => t.artistId === artistId)
        .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title))
        .map((t) => t.id),
    [tracks, counts, artistId],
  );
}

/** Liked Songs, one of your playlists, or a provider's playlist. */
export function usePlaylist(id: string): Playlist | undefined {
  const liked = useLibrary((s) => (id === LIKED_ID ? s.liked : null));
  const likedAt = useLibrary((s) => s.likedAt);
  const owner = useLibrary((s) => s.profileName);
  const own = useLibrary((s) => s.playlists.find((p) => p.id === id));
  const provided = useCatalog((c) => c.playlists[id]);
  useFetchOnMiss(id === LIKED_ID || id.startsWith("user:") ? undefined : id, !!provided, music.getPlaylist);
  return useMemo(() => {
    if (liked) {
      return {
        id: LIKED_ID,
        name: "Liked Songs",
        description: "Everything you've hearted, newest first.",
        owner: owner || "You",
        kind: "liked",
        palette: ["#d6cfe8", "#ecd4d6", "#cfdcea"],
        motif: "haze",
        trackIds: liked,
        updated: liked.length ? likedAt[liked[0]] : undefined,
        addedAt: likedAt,
      } satisfies Playlist;
    }
    return own ?? provided;
  }, [liked, likedAt, owner, own, provided]);
}

// ---------------------------------------------------------------------------
// Cards: one shape for anything shown as a card (album, playlist, artist).

export interface Card {
  key: string;
  id: string;
  kind: "album" | "playlist" | "artist";
  spec: CoverSpec;
  title: string;
  subtitle: string;
  play?: () => void;
}

export const playAlbum = (a: Album) => usePlayer.getState().play(a.trackIds, 0, { type: "album", id: a.id, name: a.title });
export const playPlaylist = (p: Playlist) => usePlayer.getState().play(p.trackIds, 0, { type: "playlist", id: p.id, name: p.name });

export function albumCard(a: Album, subtitle?: string): Card {
  return { key: a.id, id: a.id, kind: "album", spec: coverForAlbum(a), title: a.title, subtitle: subtitle ?? catalog().artists[a.artistId]?.name ?? "", play: () => playAlbum(a) };
}

export function playlistCard(p: Playlist, subtitle?: string): Card {
  return { key: p.id, id: p.id, kind: "playlist", spec: coverForPlaylist(p), title: p.name, subtitle: subtitle ?? p.description, play: p.trackIds.length ? () => playPlaylist(p) : undefined };
}

// ---------------------------------------------------------------------------
// Home

export interface HomeFeed {
  tagline: string;
  empty: boolean;
  recent: Card[];
  featured: { title: string; subtitle: string; cards: Card[] };
  mixes: Playlist[];
  ranked: { title: string; subtitle: string; rows: { album: Album; metric: string }[] };
}

export function useHomeFeed(): HomeFeed {
  const { tracks, albums, playlists } = useCatalog(useShallow((c) => ({ tracks: c.tracks, albums: c.albums, playlists: c.playlists })));
  const { history, playCounts, own, liked } = useLibrary(useShallow((s) => ({ history: s.history, playCounts: s.playCounts, own: s.playlists, liked: s.liked })));

  return useMemo(() => {
    const local = libraryProviders().map((p) => p.id);
    const isLocal = (id: string) => local.includes(providerOf(id));
    const localAlbums = Object.values(albums).filter((a) => isLocal(a.id));
    const localTracks = Object.values(tracks).filter((t) => isLocal(t.id));
    const playlistById = (id: string) => (id === LIKED_ID ? undefined : own.find((p) => p.id === id) ?? playlists[id]);

    // Recently played: the album or playlist each song was played from.
    const seen = new Set<string>();
    const recent: Card[] = [];
    for (const h of history) {
      if (recent.length >= 10) break;
      let card: Card | undefined;
      if (h.contextType === "playlist" && h.contextId) {
        const p = h.contextId === LIKED_ID ? undefined : playlistById(h.contextId);
        if (p) card = playlistCard(p, `Playlist · ${p.owner}`);
      }
      if (!card) {
        const album = albums[tracks[h.trackId]?.albumId ?? ""];
        if (album) card = albumCard(album);
      }
      if (card && !seen.has(card.id)) {
        seen.add(card.id);
        recent.push(card);
      }
    }
    const recentlyAdded = [...localAlbums].sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));

    // Editorial playlists when a provider has them, otherwise what's new on disk.
    const editorial = Object.values(playlists).filter((p) => p.kind === "made-for-you");
    const featured = editorial.length
      ? { title: "Made for you", subtitle: "Refreshed through the week, from what you actually play", cards: editorial.slice(0, 6).map((p) => playlistCard(p)) }
      : { title: "Recently added", subtitle: "New in your library", cards: recentlyAdded.slice(0, 6).map((a) => albumCard(a, a.year ? `${a.year} · ${catalog().artists[a.artistId]?.name ?? ""}` : undefined)) };

    const mixes = Object.values(playlists).filter((p) => p.kind === "mix").slice(0, 4);

    // Most played albums from your history, else the provider's popular albums.
    const albumPlays = new Map<string, number>();
    for (const [id, n] of Object.entries(playCounts)) {
      const albumId = tracks[id]?.albumId;
      if (albumId && albums[albumId]) albumPlays.set(albumId, (albumPlays.get(albumId) ?? 0) + n);
    }
    let ranked: HomeFeed["ranked"];
    if (albumPlays.size >= 4) {
      ranked = {
        title: "Most played",
        subtitle: "From your listening history",
        rows: [...albumPlays.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([id, n]) => ({ album: albums[id], metric: `${n} play${n === 1 ? "" : "s"}` })),
      };
    } else {
      const popularity = (a: Album) => a.trackIds.reduce((sum, t) => sum + (tracks[t]?.plays ?? 0), 0) / 7;
      const popular = Object.values(albums).filter((a) => popularity(a) > 0);
      // A different handful each day.
      const rand = seeded(new Date().toDateString());
      ranked = popular.length
        ? {
            title: "Popular albums",
            subtitle: "Most played on Opaline this week",
            rows: popular.sort((a, b) => popularity(b) - popularity(a)).slice(0, 8).map((album) => ({ album, metric: `${compactNumber(popularity(album))} plays` })),
          }
        : {
            title: "From your library",
            subtitle: "A few albums to start with",
            rows: localAlbums
              .map((album) => ({ album, r: rand() }))
              .sort((a, b) => a.r - b.r)
              .map(({ album }) => album)
              .slice(0, 8)
              .map((album) => ({ album, metric: `${album.trackIds.length} songs` })),
          };
    }

    const tagline = !local.length
      ? "Two new releases from artists you follow, and a fresh Discover Weekly."
      : localTracks.length
        ? `${localTracks.length.toLocaleString()} songs and ${localAlbums.length.toLocaleString()} albums in your library${liked.length ? `, ${liked.length} liked` : ""}.`
        : "Add a music folder to build your library.";

    return { tagline, empty: !!local.length && !localTracks.length, recent, featured, mixes, ranked };
  }, [tracks, albums, playlists, history, playCounts, own, liked]);
}

// ---------------------------------------------------------------------------
// Library

/** Albums in your library: everything from your own music plus saved albums. */
export function useLibraryAlbums() {
  const albums = useCatalog((c) => c.albums);
  const saved = useLibrary((s) => s.savedAlbums);
  return useMemo(() => {
    const local = libraryProviders().map((p) => p.id);
    const own = Object.values(albums)
      .filter((a) => local.includes(providerOf(a.id)))
      .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
    const savedAlbums = saved.map((id) => albums[id]).filter((a): a is Album => !!a && !local.includes(providerOf(a.id)));
    return [...savedAlbums, ...own];
  }, [albums, saved]);
}

export function useLibraryArtists() {
  const artists = useCatalog((c) => c.artists);
  return useMemo(() => {
    const local = libraryProviders().map((p) => p.id);
    const list = Object.values(artists);
    const own = list.filter((a) => local.includes(providerOf(a.id)));
    return own.length || local.length ? own : list;
  }, [artists]);
}

/** Every song in your own library, or Liked Songs when you only stream. */
export function useLibrarySongs() {
  const tracks = useCatalog((c) => c.tracks);
  const liked = useLibrary((s) => s.liked);
  return useMemo(() => {
    const local = libraryProviders().map((p) => p.id);
    if (!local.length) return { ids: liked, context: { type: "library", id: LIKED_ID, name: "Liked Songs" } as PlayContext };
    const ids = Object.values(tracks)
      .filter((t) => local.includes(providerOf(t.id)))
      .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0) || a.title.localeCompare(b.title))
      .map((t) => t.id);
    return { ids, context: { type: "library", id: "songs", name: "Your library" } as PlayContext };
  }, [tracks, liked]);
}

// ---------------------------------------------------------------------------
// Search

export interface SearchState {
  loading: boolean;
  tracks: string[];
  albums: string[];
  artists: string[];
  playlists: string[];
}

const noResults: SearchState = { loading: false, tracks: [], albums: [], artists: [], playlists: [] };

export function useSearch(query: string): SearchState {
  const [state, setState] = useState<SearchState>({ ...noResults, loading: true });
  const ready = useCatalog((c) => c.ready);
  const own = useLibrary((s) => s.playlists);

  useEffect(() => {
    const q = query.trim();
    if (!q || !ready) return setState(noResults);
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    const timer = setTimeout(async () => {
      const r = await music.search(q).catch(() => null);
      if (!alive) return;
      const lower = q.toLowerCase();
      const ownHits = own.filter((p) => p.name.toLowerCase().includes(lower) || p.description.toLowerCase().includes(lower));
      setState({
        loading: false,
        tracks: r?.tracks.map((t) => t.id) ?? [],
        albums: r?.albums.map((a) => a.id) ?? [],
        artists: r?.artists.map((a) => a.id) ?? [],
        playlists: [...ownHits.map((p) => p.id), ...(r?.playlists.map((p) => p.id) ?? [])],
      });
    }, 120);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, ready, own]);

  return state;
}

export function useGenres(): Genre[] {
  const genres = useCatalog((c) => c.genres);
  return useMemo(() => Object.values(genres).flat().slice(0, 8), [genres]);
}

export { coverForAlbum, coverForArtist, coverForPlaylist };
