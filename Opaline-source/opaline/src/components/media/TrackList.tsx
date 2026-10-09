import { memo, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { useCatalog, coverForAlbum } from "@/stores/catalogStore";
import { usePlayer, type PlayContext } from "@/stores/playerStore";
import { useLibrary } from "@/stores/libraryStore";
import { useUI } from "@/stores/uiStore";
import { formatDuration, relativeDay, seeded } from "@/music/format";
import { cx } from "@/lib/cx";
import { Icon } from "@/components/ui/Icon";
import { Artwork, Equalizer } from "./Artwork";
import { openTrackMenu } from "./TrackMenu";

interface TrackListProps {
  ids: string[];
  context: PlayContext;
  showAlbum?: boolean;
  showArt?: boolean;
  showAdded?: boolean;
  header?: boolean;
  /** When each song was added to this collection (ms), for the Added column. */
  addedAt?: Record<string, number>;
  /** Offered in the song menu when the list can be edited. */
  onRemove?: (index: number) => void;
}

const ROW = 54;
/** Longer lists only render the rows near the viewport. */
const WINDOW_FROM = 160;
const OVERSCAN = 12;

const sampleAdded = (id: string) => Date.now() - Math.floor(seeded(`added:${id}`)() * 120) * 86_400_000;

export function TrackList({ ids, context, showAlbum, showArt, showAdded, header = true, addedAt, onRemove }: TrackListProps) {
  const columns = cx(
    "grid items-center gap-4",
    showAlbum && showAdded
      ? "grid-cols-[28px_minmax(0,5fr)_minmax(0,3fr)_110px_88px]"
      : showAlbum
        ? "grid-cols-[28px_minmax(0,5fr)_minmax(0,3fr)_88px]"
        : "grid-cols-[28px_minmax(0,1fr)_88px]",
  );
  const body = useRef<HTMLDivElement>(null);
  const windowed = ids.length > WINDOW_FROM;
  const [range, setRange] = useState<[number, number]>([0, Math.min(ids.length, 60)]);

  useLayoutEffect(() => {
    if (!windowed) return;
    const el = body.current;
    const scroller = el?.closest<HTMLElement>(".scroll");
    if (!el || !scroller) return;
    const update = () => {
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      const start = Math.max(0, Math.floor(-top / ROW) - OVERSCAN);
      const end = Math.min(ids.length, Math.ceil((scroller.clientHeight - top) / ROW) + OVERSCAN);
      setRange((r) => (r[0] === start && r[1] === end ? r : [start, end]));
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      scroller.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [windowed, ids.length]);

  const [start, end] = windowed ? range : [0, ids.length];

  return (
    <div role="table" aria-label="Songs" aria-rowcount={ids.length}>
      {header && (
        <div role="row" className={cx(columns, "mb-1 h-9 border-b border-hairline px-3 text-[11.5px] font-medium tracking-[0.08em] text-fg-3 uppercase")}>
          <span className="text-right">#</span>
          <span>Title</span>
          {showAlbum && <span>Album</span>}
          {showAdded && <span>Added</span>}
          <span className="flex justify-end pr-1">
            <Icon name="clock" size={15} />
          </span>
        </div>
      )}
      <div ref={body} style={windowed ? { paddingTop: start * ROW, height: ids.length * ROW, boxSizing: "border-box" } : undefined}>
        {ids.slice(start, end).map((id, i) => (
          <TrackRow
            key={`${id}-${start + i}`}
            id={id}
            index={start + i}
            ids={ids}
            context={context}
            columns={columns}
            showAlbum={showAlbum}
            showArt={showArt}
            added={showAdded ? (addedAt?.[id] ?? null) : undefined}
            onRemove={onRemove}
          />
        ))}
      </div>
    </div>
  );
}

interface RowProps {
  id: string;
  index: number;
  ids: string[];
  context: PlayContext;
  columns: string;
  showAlbum?: boolean;
  showArt?: boolean;
  /** undefined hides the column; null falls back to when the song joined the library. */
  added?: number | null;
  onRemove?: (index: number) => void;
}

const TrackRow = memo(function TrackRow({ id, index, ids, context, columns, showAlbum, showArt, added, onRemove }: RowProps) {
  const t = useCatalog((c) => c.tracks[id]);
  const album = useCatalog((c) => (t ? c.albums[t.albumId] : undefined));
  const artist = useCatalog((c) => (t ? c.artists[t.artistId] : undefined));
  const current = usePlayer((s) => s.queue[s.index] === id);
  const playing = usePlayer((s) => s.isPlaying);
  const liked = useLibrary((s) => s.liked.includes(id));
  const toggleLike = useLibrary((s) => s.toggleLike);
  const navigate = useUI((s) => s.navigate);

  if (!t) return <div role="row" className={cx(columns, "h-[54px] px-3 text-[13px] text-fg-3")} />;

  const play = () => {
    const player = usePlayer.getState();
    if (current) player.toggle();
    else player.play(ids, index, context);
  };
  const menu = (e: MouseEvent) => {
    e.preventDefault();
    openTrackMenu({ x: e.clientX, y: e.clientY, trackId: id, onRemove: onRemove && (() => onRemove(index)) });
  };
  const addedTime = added === undefined ? undefined : (added ?? t.addedAt ?? sampleAdded(id));

  return (
    <div role="row" onDoubleClick={play} onContextMenu={menu} className={cx(columns, "track-row group h-[54px] rounded-[10px] px-3", current && "is-current")}>
      <span className="relative flex justify-end text-[13px] text-fg-3 tabular-nums">
        {current ? (
          <span className="group-hover:hidden">
            <Equalizer paused={!playing} />
          </span>
        ) : (
          <span className="group-hover:hidden">{index + 1}</span>
        )}
        <button type="button" aria-label={current && playing ? `Pause ${t.title}` : `Play ${t.title}`} onClick={play} className="hidden text-fg group-hover:block">
          <Icon name={current && playing ? "pause" : "play"} size={15} />
        </button>
      </span>

      <span className="flex min-w-0 items-center gap-3">
        {showArt && album && <Artwork spec={coverForAlbum(album)} radius={6} className="size-10 shrink-0" />}
        <span className="min-w-0">
          <span className={cx("block truncate text-[14px] font-medium", current ? "text-accent" : "text-fg")}>{t.title}</span>
          <button
            type="button"
            onClick={() => navigate({ name: "artist", id: t.artistId })}
            className="block max-w-full truncate text-left text-[12.5px] text-fg-2 decoration-hairline underline-offset-2 hover:text-fg hover:underline"
          >
            {artist?.name ?? "Unknown Artist"}
          </button>
        </span>
      </span>

      {showAlbum && (
        <button
          type="button"
          onClick={() => album && navigate({ name: "album", id: album.id })}
          className="min-w-0 truncate text-left text-[13px] text-fg-2 decoration-hairline underline-offset-2 hover:text-fg hover:underline"
        >
          {album?.title}
        </button>
      )}
      {addedTime !== undefined && <span className="text-[13px] text-fg-2">{relativeDay(addedTime)}</span>}

      <span className="flex items-center justify-end gap-2">
        <button
          type="button"
          aria-label={liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
          aria-pressed={liked}
          onClick={() => toggleLike(id)}
          className={cx("heart-btn transition-opacity", liked ? "text-accent opacity-100" : "text-fg-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100")}
        >
          <Icon name={liked ? "heartFill" : "heart"} size={16} />
        </button>
        <span className="w-9 text-right font-mono text-[12px] text-fg-2 tabular-nums">{t.duration ? formatDuration(t.duration) : "–:––"}</span>
        <button
          type="button"
          aria-label={`More options for ${t.title}`}
          title="More options"
          onClick={menu}
          className="text-fg-2 opacity-0 transition-opacity group-hover:opacity-100 hover:text-fg focus-visible:opacity-100"
        >
          <Icon name="more" size={16} />
        </button>
      </span>
    </div>
  );
});
