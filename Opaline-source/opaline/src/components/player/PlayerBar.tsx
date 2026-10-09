import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { coverForAlbum, useCatalog } from "@/stores/catalogStore";
import { devices } from "@/services/devices";
import { formatDuration } from "@/music/format";
import { useCurrentTrack, usePlayer } from "@/stores/playerStore";
import { useLibrary } from "@/stores/libraryStore";
import { useUI } from "@/stores/uiStore";
import { spring } from "@/styles/motion";
import { cx } from "@/lib/cx";
import { Glass, IconButton } from "@/components/glass/Glass";
import { Icon } from "@/components/ui/Icon";
import { Popover, Slider } from "@/components/ui/Controls";
import { Artwork } from "@/components/media/Artwork";

/** Persistent playback bar: thick glass across the full width of the window. */
export function PlayerBar() {
  return (
    <Glass
      depth="bar"
      role="region"
      aria-label="Player"
      className="absolute inset-x-0 bottom-0 z-40 grid h-[var(--playerbar-h)] grid-cols-[minmax(0,1fr)_minmax(380px,620px)_minmax(0,1fr)] items-center gap-8 px-5"
    >
      <NowPlayingMini />
      <Transport />
      <OutputControls />
    </Glass>
  );
}

function NowPlayingMini() {
  const track = useCurrentTrack();
  const album = useCatalog((c) => (track ? c.albums[track.albumId] : undefined));
  const artist = useCatalog((c) => (track ? c.artists[track.artistId] : undefined));
  const npOpen = useUI((s) => s.nowPlaying);
  const openNowPlaying = useUI((s) => s.openNowPlaying);
  const closeNowPlaying = useUI((s) => s.closeNowPlaying);
  const navigate = useUI((s) => s.navigate);
  const liked = useLibrary((s) => !!track && s.liked.includes(track.id));
  const toggleLike = useLibrary((s) => s.toggleLike);

  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <button
        type="button"
        onClick={() => (npOpen ? closeNowPlaying() : openNowPlaying())}
        disabled={!track}
        aria-label={npOpen ? "Close Now Playing" : "Open Now Playing"}
        className="group relative size-[54px] shrink-0"
      >
        {npOpen || !album ? (
          <span className="block size-full rounded-[9px] bg-hover" />
        ) : (
          <Artwork key={album.id} spec={coverForAlbum(album)} layoutId="np-art" radius={9} className="size-full" />
        )}
        {!npOpen && album && (
          <span className="absolute inset-0 grid place-items-center rounded-[9px] bg-black/20 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <Icon name="expand" size={16} />
          </span>
        )}
      </button>

      <div className="relative min-w-0 flex-1">
        <AnimatePresence mode="popLayout" initial={false}>
          {track ? (
            <motion.div key={track.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={spring.soft} className="min-w-0">
              <button type="button" onClick={() => openNowPlaying()} className="block max-w-full truncate text-left text-[14px] font-medium text-fg hover:underline hover:decoration-hairline hover:underline-offset-2">
                {track.title}
              </button>
              <button type="button" onClick={() => navigate({ name: "artist", id: track.artistId })} className="block max-w-full truncate text-left text-[12.5px] text-fg-2 hover:text-fg">
                {artist?.name ?? "Unknown Artist"}
              </button>
            </motion.div>
          ) : (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-w-0 text-[13px] text-fg-3">
              Nothing playing
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {track && <HeartButton liked={liked} onToggle={() => toggleLike(track.id)} />}
    </div>
  );
}

export function HeartButton({ liked, onToggle, size = 32 }: { liked: boolean; onToggle: () => void; size?: number }) {
  return (
    <button
      type="button"
      aria-label={liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
      aria-pressed={liked}
      onClick={onToggle}
      data-ripple=""
      className={cx("icon-ghost ripple-host relative grid shrink-0 place-items-center rounded-full", liked && "!text-accent")}
      style={{ width: size, height: size }}
    >
      <motion.span key={String(liked)} initial={{ scale: liked ? 0.6 : 1 }} animate={{ scale: 1 }} transition={spring.snappy} className="grid place-items-center">
        <Icon name={liked ? "heartFill" : "heart"} size={18} />
      </motion.span>
    </button>
  );
}

function Transport() {
  const isPlaying = usePlayer((s) => s.isPlaying);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const { toggle, next, prev, toggleShuffle, cycleRepeat } = usePlayer.getState();

  return (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <div className="flex items-center gap-3">
        <IconButton icon="shuffle" label={shuffle ? "Turn off shuffle" : "Shuffle"} active={shuffle} onClick={toggleShuffle} iconSize={17} />
        <IconButton icon="prev" label="Previous" variant="glass" size={34} iconSize={15} onClick={prev} />
        <PlayButton playing={isPlaying} onClick={toggle} />
        <IconButton icon="next" label="Next" variant="glass" size={34} iconSize={15} onClick={() => next()} />
        <IconButton icon="repeat" label={repeat === "off" ? "Repeat" : repeat === "all" ? "Repeat one" : "Turn off repeat"} active={repeat !== "off"} onClick={cycleRepeat} iconSize={17}>
          {repeat === "one" && <span className="absolute top-[5px] right-[5px] text-[8px] leading-none font-semibold">1</span>}
        </IconButton>
      </div>
      <Progress />
    </div>
  );
}

export function PlayButton({ playing, onClick, size = 42 }: { playing: boolean; onClick: () => void; size?: number }) {
  return (
    <button
      type="button"
      aria-label={playing ? "Pause" : "Play"}
      data-glass=""
      data-ripple=""
      onClick={onClick}
      className="play-main ripple-host glass glass-solid glass-interactive grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={playing ? "pause" : "play"}
          initial={{ scale: 0.55, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.55, opacity: 0 }}
          transition={spring.snappy}
          className={cx("grid place-items-center", !playing && "translate-x-px")}
        >
          <Icon name={playing ? "pause" : "play"} size={Math.round(size * 0.42)} />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function Progress() {
  const position = usePlayer((s) => s.position);
  const seek = usePlayer((s) => s.seek);
  const track = useCurrentTrack();
  const [scrub, setScrub] = useState<number | null>(null);
  const duration = track?.duration ?? 0;
  const shown = scrub !== null ? scrub * duration : position;

  return (
    <div className="flex w-full items-center gap-3">
      <span className="w-10 text-right font-mono text-[11px] text-fg-3 tabular-nums">{formatDuration(shown)}</span>
      <Slider
        className="flex-1"
        label="Seek"
        value={duration ? position / duration : 0}
        onChange={setScrub}
        onCommit={(v) => seek(v * duration)}
        step={duration ? 5 / duration : 0.02}
        valueText={(v) => `${formatDuration(v * duration)} of ${formatDuration(duration)}`}
      />
      <span className="w-10 font-mono text-[11px] text-fg-3 tabular-nums">{formatDuration(duration)}</span>
    </div>
  );
}

function OutputControls() {
  const queueOpen = useUI((s) => s.queueOpen);
  const toggleQueue = useUI((s) => s.toggleQueue);
  const npOpen = useUI((s) => s.nowPlaying);
  const npTab = useUI((s) => s.nowPlayingTab);
  const openNowPlaying = useUI((s) => s.openNowPlaying);
  const closeNowPlaying = useUI((s) => s.closeNowPlaying);
  const lyricsOn = npOpen && npTab === "lyrics";

  return (
    <div className="flex min-w-0 items-center justify-end gap-1">
      <IconButton icon="lyrics" label="Lyrics" active={lyricsOn} onClick={() => (lyricsOn ? closeNowPlaying() : openNowPlaying("lyrics"))} />
      <IconButton icon="queue" label="Queue" active={queueOpen} onClick={() => toggleQueue()} />
      <DeviceButton />
      <Volume />
    </div>
  );
}

function DeviceButton() {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const deviceId = usePlayer((s) => s.deviceId);
  const setDevice = usePlayer((s) => s.setDevice);
  const current = devices.find((d) => d.id === deviceId)!;

  return (
    <div ref={anchor} className="relative">
      <IconButton icon={current.kind === "headphones" ? "headphones" : current.kind === "cast" ? "cast" : "speaker"} label={`Output: ${current.name}`} active={open} onClick={() => setOpen((o) => !o)} />
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} className="right-[-8px] bottom-[calc(100%+18px)] w-[300px] p-2">
        <div className="px-3 pt-2 pb-1.5 text-[11px] font-medium tracking-[0.12em] text-fg-3 uppercase">Play on</div>
        {devices.map((d) => {
          const on = d.id === deviceId;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDevice(d.id);
                setOpen(false);
              }}
              className={cx("flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors hover:bg-hover", on && "text-accent")}
            >
              <Icon name={d.kind === "headphones" ? "headphones" : d.kind === "cast" ? "cast" : "speaker"} size={19} className={on ? "" : "text-fg-2"} />
              <span className="min-w-0 flex-1">
                <span className={cx("block truncate text-[13.5px] font-medium", on ? "text-accent" : "text-fg")}>{d.name}</span>
                <span className="block truncate text-[12px] text-fg-3">{d.detail}</span>
              </span>
              {on && <Icon name="check" size={16} />}
            </button>
          );
        })}
      </Popover>
    </div>
  );
}

function Volume() {
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const setVolume = usePlayer((s) => s.setVolume);
  const toggleMute = usePlayer((s) => s.toggleMute);
  const level = muted ? 0 : volume;

  return (
    <div className="ml-1 flex items-center gap-1.5">
      <IconButton icon={level === 0 ? "mute" : level < 0.5 ? "volumeLow" : "volume"} label={muted ? "Unmute" : "Mute"} onClick={toggleMute} />
      <Slider className="w-[104px]" label="Volume" value={level} onCommit={setVolume} onChange={(v) => v !== null && setVolume(v)} valueText={(v) => `${Math.round(v * 100)}%`} />
    </div>
  );
}
