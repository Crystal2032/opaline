import { useMemo } from "react";
import { artistName as nameOf, coverForAlbum, coverForArtist, totalDuration, useCatalog } from "@/stores/catalogStore";
import { usePlayer } from "@/stores/playerStore";
import { useLibrary } from "@/stores/libraryStore";
import { useUI } from "@/stores/uiStore";
import { playAlbum, useAlbum } from "@/music/hooks";
import { formatLong } from "@/music/format";
import { IconButton, PillButton } from "@/components/glass/Glass";
import { Artwork, MediaCard, SectionHeader } from "@/components/media/Artwork";
import { CollectionHeader } from "@/components/media/CollectionHeader";
import { TrackList } from "@/components/media/TrackList";

export function AlbumPage({ id, from }: { id: string; from?: string }) {
  const album = useAlbum(id);
  const artist = useCatalog((c) => (album ? c.artists[album.artistId] : undefined));
  const albums = useCatalog((c) => c.albums);
  const navigate = useUI((s) => s.navigate);
  const saved = useLibrary((s) => s.savedAlbums.includes(id));
  const toggleSave = useLibrary((s) => s.toggleSaveAlbum);

  const related = useMemo(() => {
    if (!album) return { list: [], byArtist: false };
    const all = Object.values(albums).filter((a) => a.id !== id);
    const moreByArtist = all.filter((a) => a.artistId === album.artistId);
    const similar = all.filter((a) => a.artistId !== album.artistId && ((album.genre && a.genre === album.genre) || (album.label && a.label === album.label)));
    const list = [...moreByArtist, ...similar, ...all].filter((a, i, xs) => xs.findIndex((x) => x.id === a.id) === i).slice(0, 6);
    return { list, byArtist: moreByArtist.length > 0 };
  }, [albums, album, id]);

  if (!album) return null;
  const context = { type: "album" as const, id, name: album.title };
  const artistName = artist?.name ?? "Unknown Artist";

  return (
    <div>
      <CollectionHeader
        spec={coverForAlbum(album)}
        layoutId={from ?? `album-${id}`}
        eyebrow={album.genre ? `Album · ${album.genre}` : "Album"}
        title={album.title}
        byline={
          <>
            {artist && <Artwork spec={coverForArtist(artist)} radius={99} className="size-6" />}
            <button type="button" onClick={() => navigate({ name: "artist", id: album.artistId })} className="font-medium text-fg hover:underline hover:decoration-hairline hover:underline-offset-2">
              {artistName}
            </button>
            {album.year && (
              <>
                <span className="text-fg-3">·</span>
                <span>{album.year}</span>
              </>
            )}
            <span className="text-fg-3">·</span>
            <span>
              {album.trackIds.length} {album.trackIds.length === 1 ? "song" : "songs"}, {formatLong(totalDuration(album.trackIds))}
            </span>
          </>
        }
        actions={
          <>
            <PillButton icon="play" variant="solid" disabled={!album.trackIds.length} onClick={() => playAlbum(album)} className="pr-5 pl-4">
              Play
            </PillButton>
            <PillButton
              icon="shuffle"
              disabled={!album.trackIds.length}
              onClick={() => {
                const p = usePlayer.getState();
                if (!p.shuffle) p.toggleShuffle();
                p.play(album.trackIds, Math.floor(Math.random() * album.trackIds.length), context);
              }}
            >
              Shuffle
            </PillButton>
            <IconButton icon={saved ? "heartFill" : "heart"} label={saved ? "Remove from Library" : "Save to Library"} variant="glass" size={36} active={saved} onClick={() => toggleSave(id)} />
            <IconButton icon="plus" label="Add to queue" variant="glass" size={36} onClick={() => usePlayer.getState().addToQueue(album.trackIds)} />
          </>
        }
      />

      <div className="px-7">
        <TrackList ids={album.trackIds} context={context} />
      </div>

      <footer className="mt-8 px-10 text-[12.5px] leading-relaxed text-fg-3">
        {album.released && <div>Released {album.released}</div>}
        {(album.label || album.format) && (
          <div>{[album.label && `℗ ${album.year ?? ""} ${album.label}`.replace("  ", " "), album.format].filter(Boolean).join(" · ")}</div>
        )}
      </footer>

      {related.list.length > 0 && (
        <section className="mt-14 px-10">
          <SectionHeader title={related.byArtist ? `More by ${artistName} and similar` : "You might also like"} />
          <div className="grid grid-cols-6 gap-6">
            {related.list.map((a) => (
              <MediaCard
                key={a.id}
                spec={coverForAlbum(a)}
                title={a.title}
                subtitle={[a.year, nameOf(a.artistId)].filter(Boolean).join(" · ")}
                layoutId={`rel-${a.id}`}
                onOpen={() => navigate({ name: "album", id: a.id, from: `rel-${a.id}` })}
                onPlay={() => playAlbum(a)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
