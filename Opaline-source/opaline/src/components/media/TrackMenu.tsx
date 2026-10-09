import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import { create } from "zustand";
import { useCatalog } from "@/stores/catalogStore";
import { usePlayer } from "@/stores/playerStore";
import { useLibrary } from "@/stores/libraryStore";
import { useUI } from "@/stores/uiStore";
import { spring } from "@/styles/motion";
import { Glass } from "@/components/glass/Glass";
import { Icon, type IconName } from "@/components/ui/Icon";

interface MenuRequest {
  x: number;
  y: number;
  trackId: string;
  onRemove?: () => void;
}

const useMenu = create<{ request: MenuRequest | null }>(() => ({ request: null }));

/** Opens the song menu at the pointer (right-click, or the row's More button). */
export const openTrackMenu = (request: MenuRequest) => useMenu.setState({ request });
const close = () => useMenu.setState({ request: null });

/** Rendered once by the app; shows the song menu when one is requested. */
export function TrackMenuHost() {
  const request = useMenu((s) => s.request);
  return <AnimatePresence>{request && <TrackMenu key={`${request.trackId}-${request.x}-${request.y}`} {...request} />}</AnimatePresence>;
}

function TrackMenu({ x, y, trackId, onRemove }: MenuRequest) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const track = useCatalog((c) => c.tracks[trackId]);
  const liked = useLibrary((s) => s.liked.includes(trackId));
  const playlists = useLibrary((s) => s.playlists);
  const navigate = useUI((s) => s.navigate);

  // Keep the menu inside the window.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ left: Math.min(x, window.innerWidth - r.width - 12), top: Math.min(y, window.innerHeight - r.height - 12) });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", close);
    };
  }, []);

  if (!track) return null;
  const run = (fn: () => void) => () => {
    fn();
    close();
  };

  return (
    <Glass
      ref={ref}
      depth="float"
      role="menu"
      aria-label={`${track.title} options`}
      initial={{ "--reveal": 0, y: 4, scale: 0.98 } as never}
      animate={{ "--reveal": 1, y: 0, scale: 1 } as never}
      exit={{ "--reveal": 0, y: 4, scale: 0.98, transition: { duration: 0.12 } } as never}
      transition={spring.snappy}
      className="popover fixed z-[60] w-[248px] rounded-[14px] p-1.5"
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Item icon="queue" onClick={run(() => usePlayer.getState().playNext(trackId))}>
        Play next
      </Item>
      <Item icon="list" onClick={run(() => usePlayer.getState().addToQueue([trackId]))}>
        Add to queue
      </Item>
      <Item icon={liked ? "heartFill" : "heart"} onClick={run(() => useLibrary.getState().toggleLike(trackId))}>
        {liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
      </Item>
      {onRemove && (
        <Item icon="close" onClick={run(onRemove)}>
          Remove from this playlist
        </Item>
      )}

      <Divider />
      <div className="px-3 pt-1.5 pb-1 text-[11px] font-medium tracking-[0.12em] text-fg-3 uppercase">Add to playlist</div>
      <div className="scroll max-h-[188px]">
        {playlists.map((p) => (
          <Item key={p.id} icon="playlist" onClick={run(() => useLibrary.getState().addToPlaylist(p.id, [trackId]))}>
            {p.name}
          </Item>
        ))}
      </div>
      <Item
        icon="plus"
        onClick={run(() => {
          void useLibrary
            .getState()
            .createPlaylist(undefined, [trackId])
            .then((id) => navigate({ name: "playlist", id }));
        })}
      >
        New playlist
      </Item>

      <Divider />
      <Item icon="album" onClick={run(() => navigate({ name: "album", id: track.albumId }))}>
        Go to album
      </Item>
      <Item icon="artist" onClick={run(() => navigate({ name: "artist", id: track.artistId }))}>
        Go to artist
      </Item>
    </Glass>
  );
}

function Item({ icon, onClick, children }: { icon: IconName; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex h-9 w-full items-center gap-3 rounded-[9px] px-3 text-left text-[13px] font-medium text-fg transition-colors hover:bg-hover">
      <Icon name={icon} size={16} className="shrink-0 text-fg-2" />
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </button>
  );
}

const Divider = () => <div className="mx-2 my-1.5 border-t border-hairline" />;
