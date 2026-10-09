import { motion } from "framer-motion";
import { artistName, coverForAlbum, coverForArtist, coverForPlaylist, useCatalog } from "@/stores/catalogStore";
import { useLibrary } from "@/stores/libraryStore";
import { useUI } from "@/stores/uiStore";
import { useGenres, useSearch } from "@/music/hooks";
import { compactNumber } from "@/music/format";
import type { Album, Artist, CoverSpec, Playlist } from "@/music/types";
import { fadeRise, stagger } from "@/styles/motion";
import { Glass } from "@/components/glass/Glass";
import { Icon } from "@/components/ui/Icon";
import { Artwork, MediaCard, SectionHeader } from "@/components/media/Artwork";
import { TrackList } from "@/components/media/TrackList";

export function SearchPage() {
  const query = useUI((s) => s.query);
  return query.trim() ? <Results query={query.trim()} /> : <Browse />;
}

function Browse() {
  const recent = useLibrary((s) => s.recentSearches);
  const setQuery = useUI((s) => s.setQuery);
  const genres = useGenres();
  return (
    <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="px-10 pt-9">
      <motion.h1 variants={fadeRise} className="font-serif text-[clamp(44px,4vw,60px)] leading-none text-fg">
        Search
      </motion.h1>

      {recent.length > 0 && <motion.section variants={fadeRise} className="mt-9">
        <SectionHeader title="Recent searches" />
        <div className="flex flex-wrap gap-2">
          {recent.map((q) => (
            <Glass key={q} depth="thin" interactive className="rounded-full">
              <button type="button" onClick={() => setQuery(q)} className="flex h-9 items-center gap-2 px-4 text-[13px] font-medium text-fg">
                <Icon name="clock" size={14} className="text-fg-3" />
                {q}
              </button>
            </Glass>
          ))}
        </div>
      </motion.section>}

      {genres.length > 0 && <motion.section variants={fadeRise} className="mt-12">
        <SectionHeader title="Browse" subtitle="Moods, scenes and genres" />
        <div className="grid grid-cols-4 gap-5">
          {genres.map((g) => (
            <GenreTile key={g.id} name={g.name} spec={{ key: `genre:${g.id}`, palette: g.palette, motif: g.motif }} onOpen={() => setQuery(g.name)} />
          ))}
        </div>
      </motion.section>}
    </motion.div>
  );
}

function GenreTile({ name, spec, onOpen }: { name: string; spec: CoverSpec; onOpen: () => void }) {
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()} className="media-card group relative">
      <div className="media-lift relative">
        <Artwork spec={spec} radius={18} parallax className="aspect-[16/10] w-full" />
        <span className="pointer-events-none absolute bottom-4 left-5 font-serif text-[30px] leading-none text-white drop-shadow-[0_1px_12px_rgb(40_30_60/0.35)]">{name}</span>
      </div>
    </div>
  );
}

function Results({ query }: { query: string }) {
  const navigate = useUI((s) => s.navigate);
  const r = useSearch(query);
  const { tracks, albums, artists, playlists } = useCatalog((c) => c);
  const own = useLibrary((s) => s.playlists);

  const found = {
    songs: r.tracks.filter((id) => tracks[id]),
    albums: r.albums.map((id) => albums[id]).filter((a): a is Album => !!a),
    artists: r.artists.map((id) => artists[id]).filter((a): a is Artist => !!a),
    playlists: r.playlists.map((id) => own.find((p) => p.id === id) ?? playlists[id]).filter((p): p is Playlist => !!p),
  };
  const context = { type: "search" as const, id: query, name: `“${query}”` };

  const top = found.artists[0] ? { kind: "artist" as const, item: found.artists[0] } : found.albums[0] ? { kind: "album" as const, item: found.albums[0] } : null;
  const nothing = !r.loading && !found.songs.length && !found.albums.length && !found.artists.length && !found.playlists.length;
  if (r.loading && nothing) return null;

  if (nothing) {
    return (
      <div className="px-10 pt-24 text-center">
        <p className="font-serif text-[36px] text-fg">No results for “{query}”</p>
        <p className="mt-2 text-[14px] text-fg-2">Check the spelling, or try an artist, album or song name.</p>
      </div>
    );
  }

  return (
    <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="px-10 pt-8">
      <motion.div variants={fadeRise} className="grid grid-cols-[minmax(0,5fr)_minmax(0,8fr)] gap-10">
        {top && (
          <section>
            <SectionHeader title="Top result" />
            <Glass depth="thick" interactive className="rounded-[22px]">
              <div
                role="button"
                tabIndex={0}
                onClick={() => navigate(top.kind === "album" ? { name: "album", id: top.item.id } : { name: "artist", id: top.item.id })}
                className="flex flex-col gap-5 p-6"
              >
                <Artwork
                  spec={top.kind === "artist" ? coverForArtist(top.item) : coverForAlbum(top.item)}
                  radius={top.kind === "artist" ? 999 : 14}
                  className="size-[112px]"
                />
                <div>
                  <div className="text-[30px] leading-tight font-semibold tracking-[-0.02em] text-fg">{top.kind === "artist" ? top.item.name : top.item.title}</div>
                  <div className="mt-1.5 text-[13px] text-fg-2">
                    {top.kind === "artist"
                      ? ["Artist", top.item.genre, top.item.monthlyListeners && `${compactNumber(top.item.monthlyListeners)} monthly listeners`].filter(Boolean).join(" · ")
                      : `Album · ${artistName(top.item.artistId)}`}
                  </div>
                </div>
              </div>
            </Glass>
          </section>
        )}
        <section className={top ? "" : "col-span-2"}>
          <SectionHeader title="Songs" />
          <TrackList ids={found.songs.slice(0, 5)} context={context} showArt header={false} />
        </section>
      </motion.div>

      {found.albums.length > 0 && (
        <motion.section variants={fadeRise} className="mt-12">
          <SectionHeader title="Albums" />
          <div className="grid grid-cols-6 gap-6">
            {found.albums.slice(0, 6).map((a) => (
              <MediaCard key={a.id} spec={coverForAlbum(a)} title={a.title} subtitle={[a.year, artistName(a.artistId)].filter(Boolean).join(" · ")} layoutId={`search-${a.id}`} onOpen={() => navigate({ name: "album", id: a.id, from: `search-${a.id}` })} />
            ))}
          </div>
        </motion.section>
      )}

      {found.artists.length > 0 && (
        <motion.section variants={fadeRise} className="mt-12">
          <SectionHeader title="Artists" />
          <div className="grid grid-cols-6 gap-6">
            {found.artists.slice(0, 6).map((a) => (
              <MediaCard key={a.id} round spec={coverForArtist(a)} title={a.name} subtitle="Artist" onOpen={() => navigate({ name: "artist", id: a.id })} />
            ))}
          </div>
        </motion.section>
      )}

      {found.playlists.length > 0 && (
        <motion.section variants={fadeRise} className="mt-12">
          <SectionHeader title="Playlists" />
          <div className="grid grid-cols-6 gap-6">
            {found.playlists.slice(0, 6).map((p) => (
              <MediaCard key={p.id} spec={coverForPlaylist(p)} title={p.name} subtitle={`By ${p.owner}`} layoutId={`search-${p.id}`} onOpen={() => navigate({ name: "playlist", id: p.id, from: `search-${p.id}` })} />
            ))}
          </div>
        </motion.section>
      )}
    </motion.div>
  );
}
