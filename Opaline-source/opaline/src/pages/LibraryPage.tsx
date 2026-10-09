import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { coverForAlbum, coverForArtist, coverForPlaylist, useCatalog } from "@/stores/catalogStore";
import { useLibrary } from "@/stores/libraryStore";
import { useLibraryAlbums, useLibraryArtists, useLibrarySongs, usePlaylist } from "@/music/hooks";
import { compactNumber, playlistUpdatedLabel } from "@/music/format";
import { useUI, type LibraryTab } from "@/stores/uiStore";
import { ease } from "@/styles/motion";
import { Segmented, Tabs } from "@/components/ui/Controls";
import { Artwork, MediaCard } from "@/components/media/Artwork";
import { TrackList } from "@/components/media/TrackList";
import { Icon } from "@/components/ui/Icon";
import type { CoverSpec } from "@/music/types";

type View = "grid" | "list";
type Sort = "recent" | "alpha";

interface Entry {
  key: string;
  title: string;
  subtitle: string;
  meta: string;
  spec: CoverSpec;
  round?: boolean;
  open: () => void;
}

export function LibraryPage({ tab }: { tab: LibraryTab }) {
  const replace = useUI((s) => s.replace);
  const navigate = useUI((s) => s.navigate);
  const liked = usePlaylist("liked");
  const own = useLibrary((s) => s.playlists);
  const provided = useCatalog((c) => c.playlists);
  const tracks = useCatalog((c) => c.tracks);
  const albums = useLibraryAlbums();
  const artists = useLibraryArtists();
  const songs = useLibrarySongs();
  const [view, setView] = useState<View>("grid");
  const [sort, setSort] = useState<Sort>("recent");

  const entries = useMemo<Entry[]>(() => {
    let list: Entry[] = [];
    if (tab === "playlists") {
      const editorial = Object.values(provided).filter((p) => p.kind === "made-for-you");
      list = [...(liked ? [liked] : []), ...own, ...editorial].map((p) => ({
        key: p.id,
        title: p.name,
        subtitle: p.kind === "liked" ? `${p.trackIds.length} songs` : `By ${p.owner}`,
        meta: p.updated !== undefined ? `Updated ${playlistUpdatedLabel(p.updated)}` : `${p.trackIds.length} songs`,
        spec: coverForPlaylist(p),
        open: () => navigate({ name: "playlist", id: p.id, from: `lib-${p.id}` }),
      }));
    } else if (tab === "albums") {
      list = albums.map((a) => ({
        key: a.id,
        title: a.title,
        subtitle: useCatalog.getState().artists[a.artistId]?.name ?? "Unknown Artist",
        meta: [a.year, `${a.trackIds.length} songs`].filter(Boolean).join(" · "),
        spec: coverForAlbum(a),
        open: () => navigate({ name: "album", id: a.id, from: `lib-${a.id}` }),
      }));
    } else if (tab === "artists") {
      const counts = new Map<string, number>();
      for (const t of Object.values(tracks)) counts.set(t.artistId, (counts.get(t.artistId) ?? 0) + 1);
      list = artists.map((a) => ({
        key: a.id,
        title: a.name,
        subtitle: a.genre ?? "Artist",
        meta: a.monthlyListeners ? `${compactNumber(a.monthlyListeners)} monthly listeners` : `${counts.get(a.id) ?? 0} songs`,
        spec: coverForArtist(a),
        round: true,
        open: () => navigate({ name: "artist", id: a.id }),
      }));
    }
    return sort === "alpha" ? [...list].sort((x, y) => x.title.localeCompare(y.title)) : list;
  }, [tab, liked, own, provided, tracks, albums, artists, sort, navigate]);

  return (
    <div className="px-10 pt-9">
      <div className="flex items-end justify-between gap-6">
        <h1 className="font-serif text-[clamp(44px,4vw,60px)] leading-none text-fg">Library</h1>
        <div className="flex items-center gap-2 pb-1">
          <Segmented<Sort>
            id="lib-sort"
            value={sort}
            onChange={setSort}
            options={[
              { value: "recent", label: "Recent" },
              { value: "alpha", label: "A–Z" },
            ]}
          />
          {tab !== "songs" && (
            <Segmented<View>
              id="lib-view"
              value={view}
              onChange={setView}
              options={[
                { value: "grid", label: "Grid", icon: "grid" },
                { value: "list", label: "List", icon: "list" },
              ]}
            />
          )}
        </div>
      </div>

      <div className="mt-8 mb-7 border-b border-hairline">
        <Tabs<LibraryTab>
          id="library"
          value={tab}
          onChange={(t) => replace({ name: "library", tab: t })}
          options={[
            { value: "playlists", label: "Playlists" },
            { value: "albums", label: "Albums" },
            { value: "artists", label: "Artists" },
            { value: "songs", label: "Songs" },
          ]}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={`${tab}-${view}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.22, ease }}>
          {tab === "songs" ? (
            songs.ids.length ? (
              <TrackList ids={sort === "alpha" ? [...songs.ids].sort((a, b) => (tracks[a]?.title ?? "").localeCompare(tracks[b]?.title ?? "")) : songs.ids} context={songs.context} showAlbum showArt showAdded addedAt={songs.context.id === "liked" ? liked?.addedAt : undefined} />
            ) : (
              <p className="px-3 py-10 text-[14px] text-fg-2">No songs yet. Add a music folder in Settings.</p>
            )
          ) : view === "grid" ? (
            <div className="grid grid-cols-6 gap-x-6 gap-y-9">
              {entries.map((e) => (
                <MediaCard key={e.key} spec={e.spec} title={e.title} subtitle={e.subtitle} round={e.round} layoutId={e.round ? undefined : `lib-${e.key}`} onOpen={e.open} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col">
              {entries.map((e) => (
                <div key={e.key} role="button" tabIndex={0} onClick={e.open} onKeyDown={(k) => k.key === "Enter" && e.open()} className="track-row group grid h-[68px] grid-cols-[48px_minmax(0,1fr)_minmax(0,1fr)_24px] items-center gap-4 rounded-[12px] px-3">
                  <Artwork spec={e.spec} radius={e.round ? 999 : 8} layoutId={e.round ? undefined : `lib-${e.key}`} className="size-12" />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium text-fg">{e.title}</span>
                    <span className="block truncate text-[12.5px] text-fg-2">{e.subtitle}</span>
                  </span>
                  <span className="truncate text-[13px] text-fg-3">{e.meta}</span>
                  <Icon name="chevronRight" size={16} className="text-fg-3 opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
