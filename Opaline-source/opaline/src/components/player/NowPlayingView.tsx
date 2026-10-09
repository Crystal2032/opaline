import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { coverForAlbum, useCatalog } from "@/stores/catalogStore";
import { formatDuration } from "@/music/format";
import type { Album, Track } from "@/music/types";
import { useCurrentTrack, usePlayer } from "@/stores/playerStore";
import { useLibrary } from "@/stores/libraryStore";
import { useUI, type NowPlayingTab } from "@/stores/uiStore";
import { useCover } from "@/hooks/useCover";
import { spring, ease } from "@/styles/motion";
import { cx } from "@/lib/cx";
import { Glass, IconButton } from "@/components/glass/Glass";
import { Tabs } from "@/components/ui/Controls";
import { Artwork, Equalizer } from "@/components/media/Artwork";
import { HeartButton } from "./PlayerBar";

export function NowPlayingView() {
  const open = useUI((s) => s.nowPlaying);
  const track = useCurrentTrack();
  const album = useCatalog((c) => (track ? c.albums[track.albumId] : undefined));
  return <AnimatePresence>{open && track && album && <NowPlaying track={track} album={album} />}</AnimatePresence>;
}

function NowPlaying({ track, album }: { track: Track; album: Album }) {
  const artist = useCatalog((c) => c.artists[track.artistId]);
  const spec = coverForAlbum(album);
  const cover = useCover(spec);
  const context = usePlayer((s) => s.context);
  const liked = useLibrary((s) => s.liked.includes(track.id));
  const toggleLike = useLibrary((s) => s.toggleLike);
  const navigate = useUI((s) => s.navigate);
  const tab = useUI((s) => s.nowPlayingTab);
  const setTab = useUI((s) => s.setNowPlayingTab);

  // Cursor drives a very small perspective tilt and the drift of the light behind the art.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
      my.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [mx, my]);
  const rotateY = useSpring(useTransform(mx, [-1, 1], [-5, 5]), { stiffness: 120, damping: 20 });
  const rotateX = useSpring(useTransform(my, [-1, 1], [4, -4]), { stiffness: 120, damping: 20 });
  const lightX = useSpring(useTransform(mx, [-1, 1], [-36, 36]), { stiffness: 60, damping: 20 });
  const lightY = useSpring(useTransform(my, [-1, 1], [-24, 24]), { stiffness: 60, damping: 20 });

  return (
    <section className="absolute inset-0 z-30 overflow-hidden" aria-label="Now Playing">
      {/* Frosted sheet over the app; fades on its own so its blur stays live. */}
      <motion.div className="np-sheet absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease }} />

      {/* Atmospheric light from the artwork itself. */}
      <AnimatePresence>
        {cover && (
          <motion.img
            key={album.id}
            src={cover.url}
            alt=""
            aria-hidden="true"
            className="np-bloom"
            style={{ x: lightX, y: lightY }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease }}
          />
        )}
      </AnimatePresence>

      <div className="relative grid h-full grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(40px,5.5vw,112px)] px-[clamp(40px,6vw,128px)] pt-[calc(var(--titlebar-h)+20px)] pb-[calc(var(--playerbar-h)+28px)]">
        <motion.div style={{ rotateX, rotateY, transformPerspective: 1400 }} className="relative">
          <Artwork key={album.id} spec={spec} layoutId="np-art" radius={24} className="np-art size-[clamp(300px,min(30vw,52vh),460px)]" />
          {cover && (
            <motion.div className="np-reflection" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ delay: 0.35, duration: 0.6 }}>
              <img src={cover.url} alt="" />
            </motion.div>
          )}
        </motion.div>

        <motion.div
          className="flex h-full max-h-[640px] min-w-0 flex-col justify-center"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { ...spring.glide, delay: 0.08 } }}
          exit={{ opacity: 0, y: 8, transition: { duration: 0.18 } }}
        >
          <div className="text-[11.5px] font-medium tracking-[0.14em] text-fg-3 uppercase">
            Playing from <span className="tracking-normal text-fg-2 normal-case">{context?.name ?? album.title}</span>
          </div>

          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={track.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={spring.soft}>
              <h1 className="mt-4 text-[clamp(30px,3.1vw,48px)] leading-[1.04] font-semibold tracking-[-0.03em] text-balance text-fg">{track.title}</h1>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-2 text-[clamp(16px,1.35vw,20px)]">
                <button type="button" onClick={() => navigate({ name: "artist", id: track.artistId })} className="text-fg-2 hover:text-fg">
                  {artist?.name ?? "Unknown Artist"}
                </button>
                <span className="text-fg-3">·</span>
                <button type="button" onClick={() => navigate({ name: "album", id: album.id })} className="text-fg-3 hover:text-fg-2">
                  {album.year ? `${album.title}, ${album.year}` : album.title}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {(track.format ?? album.format) && <MetaChip>{track.format ?? album.format}</MetaChip>}
            {track.bpm && <MetaChip>{track.bpm} BPM</MetaChip>}
            {track.key && <MetaChip>{track.key}</MetaChip>}
            <div className="ml-1 flex items-center">
              <HeartButton liked={liked} onToggle={() => toggleLike(track.id)} />
              <IconButton icon="more" label="More options" />
            </div>
          </div>

          <div className="mt-8 border-b border-hairline">
            <Tabs<NowPlayingTab>
              id="np"
              value={tab}
              onChange={setTab}
              options={[
                { value: "lyrics", label: "Lyrics" },
                { value: "next", label: "Up next" },
                { value: "credits", label: "Credits" },
              ]}
            />
          </div>

          <div className="relative mt-2 min-h-0 flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} className="absolute inset-0" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.22, ease }}>
                {tab === "lyrics" && <Lyrics track={track} />}
                {tab === "next" && <UpNext />}
                {tab === "credits" && <Credits track={track} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function MetaChip({ children }: { children: React.ReactNode }) {
  return (
    <Glass depth="thin" className="flex h-7 items-center rounded-full px-3 text-[11.5px] font-medium text-fg-2">
      {children}
    </Glass>
  );
}

function Lyrics({ track }: { track: Track }) {
  const position = usePlayer((s) => s.position);
  const seek = usePlayer((s) => s.seek);
  const scroller = useRef<HTMLDivElement>(null);
  const lines = track.lyrics;
  const active = useMemo(() => {
    if (!lines) return -1;
    let i = -1;
    for (let j = 0; j < lines.length; j++) if (lines[j].at <= position) i = j;
    return i;
  }, [lines, position]);

  useEffect(() => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-line="${active}"]`);
    const box = scroller.current;
    if (!el || !box) return;
    box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.32, behavior: "smooth" });
  }, [active]);

  if (!lines) {
    return (
      <div className="pt-6">
        <p className="text-[15px] text-fg-2">Lyrics aren't available for this song.</p>
        <p className="mt-1 text-[13px] text-fg-3">Synced lyrics appear here when the song has them.</p>
      </div>
    );
  }

  return (
    <div ref={scroller} className="lyrics scroll relative h-full pr-4">
      <div className="py-[18%]">
        {lines.map((line, i) => {
          const d = i - active;
          return (
            <button
              key={i}
              type="button"
              data-line={i}
              onClick={() => seek(line.at)}
              className={cx(
                "lyric-line block w-full py-[5px] text-left text-[clamp(20px,1.75vw,28px)] leading-[1.25] font-semibold tracking-[-0.02em]",
                d === 0 ? "text-fg" : "text-fg-3 hover:text-fg-2",
              )}
              style={{ filter: Math.abs(d) > 2 ? "blur(0.6px)" : undefined, opacity: d < 0 ? 0.55 : 1 }}
            >
              {line.text || <span className="text-[18px] tracking-[0.3em]">· · ·</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function UpNext() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const upcoming = queue.slice(index + 1, index + 8);
  const playing = usePlayer((s) => s.isPlaying);
  return (
    <div className="scroll h-full pt-2 pr-2">
      {queue[index] && <Row id={queue[index]} current playing={playing} onClick={() => usePlayer.getState().toggle()} />}
      {upcoming.map((id, i) => (
        <Row key={id} id={id} onClick={() => usePlayer.getState().jumpTo(index + 1 + i)} />
      ))}
      {upcoming.length === 0 && <p className="px-2 py-4 text-[13px] text-fg-3">That's the end of the queue.</p>}
    </div>
  );
}

function Row({ id, current, playing, onClick }: { id: string; current?: boolean; playing?: boolean; onClick: () => void }) {
  const t = useCatalog((c) => c.tracks[id]);
  const album = useCatalog((c) => (t ? c.albums[t.albumId] : undefined));
  const artist = useCatalog((c) => (t ? c.artists[t.artistId] : undefined));
  if (!t) return null;
  return (
    <button type="button" onClick={onClick} className={cx("track-row flex h-14 w-full items-center gap-3 rounded-[11px] px-2 text-left", current && "is-current")}>
      {album ? <Artwork spec={coverForAlbum(album)} radius={7} className="size-10 shrink-0" /> : <span className="size-10 shrink-0 rounded-[7px] bg-hover" />}
      <span className="min-w-0 flex-1">
        <span className={cx("block truncate text-[14px] font-medium", current ? "text-accent" : "text-fg")}>{t.title}</span>
        <span className="block truncate text-[12.5px] text-fg-2">{artist?.name ?? "Unknown Artist"}</span>
      </span>
      {current ? <Equalizer paused={!playing} /> : <span className="font-mono text-[12px] text-fg-3 tabular-nums">{formatDuration(t.duration)}</span>}
    </button>
  );
}

function Credits({ track }: { track: Track }) {
  if (!track.credits?.length) return <p className="pt-6 text-[15px] text-fg-2">No credits for this song.</p>;
  return (
    <dl className="grid max-w-[520px] grid-cols-[140px_1fr] gap-x-6 gap-y-4 pt-5 text-[14px]">
      {track.credits.map((c) => (
        <div key={c.role} className="contents">
          <dt className="text-fg-3">{c.role}</dt>
          <dd className="min-w-0 break-words text-fg">{c.names.join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}
