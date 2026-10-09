import { useState } from "react";
import { coverForAlbum, coverForArtist, totalDuration } from "@/stores/catalogStore";
import { usePlayer } from "@/stores/playerStore";
import { useUI } from "@/stores/uiStore";
import { playAlbum, useArtist, useArtistAlbums, useArtistTracks } from "@/music/hooks";
import { compactNumber, formatLong } from "@/music/format";
import type { Album } from "@/music/types";
import { IconButton, PillButton } from "@/components/glass/Glass";
import { MediaCard, SectionHeader } from "@/components/media/Artwork";
import { CollectionHeader } from "@/components/media/CollectionHeader";
import { TrackList } from "@/components/media/TrackList";

const POPULAR = 5;

export function ArtistPage({ id, from }: { id: string; from?: string }) {
  const artist = useArtist(id);
  const { own, appearsOn } = useArtistAlbums(id);
  const songs = useArtistTracks(id);
  const [expanded, setExpanded] = useState(false);
  if (!artist) return null;

  const context = { type: "artist" as const, id, name: artist.name };
  const facts = [
    own.length && `${own.length} ${own.length === 1 ? "album" : "albums"}`,
    `${songs.length} ${songs.length === 1 ? "song" : "songs"}`,
    songs.length && formatLong(totalDuration(songs)),
  ].filter(Boolean);

  return (
    <div>
      <CollectionHeader
        spec={coverForArtist(artist)}
        layoutId={from ?? `artist-${id}`}
        eyebrow={artist.genre ? `Artist · ${artist.genre}` : "Artist"}
        title={artist.name}
        byline={
          <>
            <span>{facts.join(" · ")}</span>
            {artist.monthlyListeners ? (
              <>
                <span className="text-fg-3">·</span>
                <span>{compactNumber(artist.monthlyListeners)} monthly listeners</span>
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <PillButton icon="play" variant="solid" disabled={!songs.length} onClick={() => usePlayer.getState().play(songs, 0, context)} className="pr-5 pl-4">
              Play
            </PillButton>
            <PillButton
              icon="shuffle"
              disabled={!songs.length}
              onClick={() => {
                const p = usePlayer.getState();
                if (!p.shuffle) p.toggleShuffle();
                p.play(songs, Math.floor(Math.random() * songs.length), context);
              }}
            >
              Shuffle
            </PillButton>
            <IconButton icon="plus" label="Add to queue" variant="glass" size={36} disabled={!songs.length} onClick={() => usePlayer.getState().addToQueue(songs)} />
          </>
        }
      />

      {songs.length > 0 && (
        <section className="px-7">
          <div className="px-3">
            <SectionHeader
              title="Popular"
              action={songs.length > POPULAR ? { label: expanded ? "Show less" : `Show all ${songs.length}`, onClick: () => setExpanded((e) => !e) } : undefined}
            />
          </div>
          <TrackList ids={expanded ? songs : songs.slice(0, POPULAR)} context={context} showAlbum showArt header={false} />
        </section>
      )}

      <AlbumGrid title="Albums" albums={own} />
      <AlbumGrid title="Appears on" albums={appearsOn} />
    </div>
  );
}

function AlbumGrid({ title, albums }: { title: string; albums: Album[] }) {
  const navigate = useUI((s) => s.navigate);
  if (!albums.length) return null;
  return (
    <section className="mt-12 px-10">
      <SectionHeader title={title} />
      <div className="grid grid-cols-6 gap-x-6 gap-y-8">
        {albums.map((a) => (
          <MediaCard
            key={a.id}
            spec={coverForAlbum(a)}
            title={a.title}
            subtitle={[a.year, `${a.trackIds.length} songs`].filter(Boolean).join(" · ")}
            layoutId={`art-${a.id}`}
            onOpen={() => navigate({ name: "album", id: a.id, from: `art-${a.id}` })}
            onPlay={() => playAlbum(a)}
          />
        ))}
      </div>
    </section>
  );
}
