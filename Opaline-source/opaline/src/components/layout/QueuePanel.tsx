import { AnimatePresence, Reorder, motion, useDragControls } from "framer-motion";
import { coverForAlbum, useCatalog } from "@/stores/catalogStore";
import { formatDuration } from "@/music/format";
import { usePlayer } from "@/stores/playerStore";
import { useUI } from "@/stores/uiStore";
import { spring } from "@/styles/motion";
import { cx } from "@/lib/cx";
import { Glass, IconButton } from "@/components/glass/Glass";
import { Icon } from "@/components/ui/Icon";
import { Artwork, Equalizer } from "@/components/media/Artwork";

/** Queue drawer: thick glass floating over the page, drag to reorder. */
export function QueuePanel() {
  const open = useUI((s) => s.queueOpen);
  const toggle = useUI((s) => s.toggleQueue);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const context = usePlayer((s) => s.context);
  const reorder = usePlayer((s) => s.reorderUpcoming);
  const clear = usePlayer((s) => s.clearUpcoming);
  const upcoming = queue.slice(index + 1);

  return (
    <AnimatePresence>
      {open && (
        <Glass
          depth="float"
          initial={{ x: 28, "--reveal": 0 } as never}
          animate={{ x: 0, "--reveal": 1 } as never}
          exit={{ x: 20, "--reveal": 0 } as never}
          transition={spring.soft}
          className="popover absolute top-[calc(var(--titlebar-h)+4px)] right-3 bottom-[calc(var(--playerbar-h)+12px)] z-30 flex w-[348px] flex-col rounded-[20px]"
          aria-label="Queue"
          role="complementary"
        >
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Queue</h2>
            <IconButton icon="close" label="Close queue" onClick={() => toggle(false)} />
          </div>

          <motion.div layoutScroll className="scroll min-h-0 flex-1 px-3 pb-4">
            <QueueHeading>Now playing</QueueHeading>
            {queue[index] ? (
              <QueueRow id={queue[index]} current onPlay={() => usePlayer.getState().toggle()} />
            ) : (
              <p className="px-2 py-4 text-[13px] text-fg-3">Nothing is playing.</p>
            )}

            <QueueHeading
              action={
                upcoming.length > 0 && (
                  <button type="button" onClick={clear} className="text-[12px] font-medium text-fg-2 hover:text-fg">
                    Clear
                  </button>
                )
              }
            >
              Next from {context?.name ?? "your queue"}
            </QueueHeading>

            {upcoming.length === 0 ? (
              <p className="px-2 py-6 text-[13px] text-fg-3">Nothing queued. Use the queue icon on any song to play it next.</p>
            ) : (
              <Reorder.Group axis="y" values={upcoming} onReorder={reorder} className="flex flex-col">
                {upcoming.map((id, i) => (
                  <DraggableRow key={id} id={id} onPlay={() => usePlayer.getState().jumpTo(index + 1 + i)} onRemove={() => usePlayer.getState().removeAt(index + 1 + i)} />
                ))}
              </Reorder.Group>
            )}
          </motion.div>
        </Glass>
      )}
    </AnimatePresence>
  );
}

function QueueHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-3 mb-1 flex items-center justify-between px-2">
      <span className="truncate text-[11px] font-medium tracking-[0.12em] text-fg-3 uppercase">{children}</span>
      {action}
    </div>
  );
}

function QueueRow({ id, current, onPlay, handle, onRemove }: { id: string; current?: boolean; onPlay: () => void; handle?: React.ReactNode; onRemove?: () => void }) {
  const t = useCatalog((c) => c.tracks[id]);
  const album = useCatalog((c) => (t ? c.albums[t.albumId] : undefined));
  const artist = useCatalog((c) => (t ? c.artists[t.artistId] : undefined));
  const playing = usePlayer((s) => s.isPlaying);
  if (!t) return null;
  return (
    <div className={cx("track-row group flex h-14 items-center gap-3 rounded-[11px] px-2", current && "is-current")} onDoubleClick={onPlay}>
      <button type="button" onClick={onPlay} aria-label={`Play ${t.title}`} className="relative shrink-0">
        {album ? <Artwork spec={coverForAlbum(album)} radius={7} className="size-10" /> : <span className="block size-10 rounded-[7px] bg-hover" />}
        <span className="absolute inset-0 grid place-items-center rounded-[7px] bg-black/25 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <Icon name={current && playing ? "pause" : "play"} size={14} />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <div className={cx("truncate text-[13.5px] font-medium", current ? "text-accent" : "text-fg")}>{t.title}</div>
        <div className="truncate text-[12px] text-fg-2">{artist?.name ?? "Unknown Artist"}</div>
      </div>
      {current ? (
        <Equalizer paused={!playing} />
      ) : (
        <span className="font-mono text-[11.5px] text-fg-3 tabular-nums group-hover:hidden">{formatDuration(t.duration)}</span>
      )}
      {onRemove && (
        <button type="button" aria-label={`Remove ${t.title} from queue`} onClick={onRemove} className="hidden text-fg-3 hover:text-fg group-hover:block">
          <Icon name="close" size={14} />
        </button>
      )}
      {handle}
    </div>
  );
}

function DraggableRow({ id, onPlay, onRemove }: { id: string; onPlay: () => void; onRemove: () => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      transition={spring.snappy}
      whileDrag={{ scale: 1.02, boxShadow: "0 12px 28px -12px rgb(var(--shadow) / 0.4)", zIndex: 5 }}
      className="relative rounded-[11px]"
    >
      <QueueRow
        id={id}
        onPlay={onPlay}
        onRemove={onRemove}
        handle={
          <span
            onPointerDown={(e) => controls.start(e)}
            aria-hidden="true"
            className="cursor-grab touch-none text-fg-3 opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          >
            <Icon name="grip" size={16} />
          </span>
        }
      />
    </Reorder.Item>
  );
}
