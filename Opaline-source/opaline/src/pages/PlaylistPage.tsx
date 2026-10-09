import { useRef, useState } from "react";
import { coverForPlaylist, totalDuration, useCatalog } from "@/stores/catalogStore";
import { usePlayer } from "@/stores/playerStore";
import { isUserPlaylist, useLibrary } from "@/stores/libraryStore";
import { useUI } from "@/stores/uiStore";
import { usePlaylist } from "@/music/hooks";
import { formatLong, playlistUpdatedLabel } from "@/music/format";
import type { Playlist } from "@/music/types";
import { IconButton, PillButton } from "@/components/glass/Glass";
import { Popover } from "@/components/ui/Controls";
import { CollectionHeader } from "@/components/media/CollectionHeader";
import { TrackList } from "@/components/media/TrackList";
import { Icon, Logo } from "@/components/ui/Icon";

const kindLabel = { user: "Playlist", "made-for-you": "Made for you", mix: "Mix", liked: "Playlist" } as const;

export function PlaylistPage({ id, from }: { id: string; from?: string }) {
  const playlist = usePlaylist(id);
  // Re-render when songs load, so durations and covers fill in.
  useCatalog((c) => c.tracks);
  if (!playlist) return null;
  const ids = playlist.trackIds;
  const context = { type: "playlist" as const, id, name: playlist.name };
  const editable = isUserPlaylist(id);
  const updated = playlistUpdatedLabel(playlist.updated);

  return (
    <div>
      <CollectionHeader
        spec={coverForPlaylist(playlist)}
        layoutId={from ?? `playlist-${id}`}
        eyebrow={kindLabel[playlist.kind]}
        title={playlist.name}
        description={playlist.description || undefined}
        byline={
          <>
            {playlist.owner === "Opaline" ? <Logo size={18} /> : null}
            <span className="font-medium text-fg">{playlist.owner}</span>
            <span className="text-fg-3">·</span>
            <span>
              {ids.length} {ids.length === 1 ? "song" : "songs"}
              {ids.length > 0 && `, ${formatLong(totalDuration(ids))}`}
            </span>
            {updated && (
              <>
                <span className="text-fg-3">·</span>
                <span>Updated {updated}</span>
              </>
            )}
          </>
        }
        actions={
          <>
            <PillButton icon="play" variant="solid" disabled={!ids.length} onClick={() => usePlayer.getState().play(ids, 0, context)} className="pr-5 pl-4">
              Play
            </PillButton>
            <PillButton
              icon="shuffle"
              disabled={!ids.length}
              onClick={() => {
                const p = usePlayer.getState();
                if (!p.shuffle) p.toggleShuffle();
                p.play(ids, Math.floor(Math.random() * ids.length), context);
              }}
            >
              Shuffle
            </PillButton>
            {editable ? <PlaylistMenu playlist={playlist} /> : <IconButton icon="plus" label="Add to queue" variant="glass" size={36} disabled={!ids.length} onClick={() => usePlayer.getState().addToQueue(ids)} />}
          </>
        }
      />
      <div className="px-7">
        {ids.length ? (
          <TrackList
            ids={ids}
            context={context}
            showAlbum
            showArt
            showAdded
            addedAt={playlist.addedAt}
            onRemove={editable ? (i) => useLibrary.getState().removeFromPlaylist(id, i) : undefined}
          />
        ) : (
          <p className="px-3 py-10 text-[14px] text-fg-2">
            {playlist.kind === "liked"
              ? "Songs you like will appear here. Tap the heart on any song to save it."
              : "This playlist is empty. Right-click any song and choose Add to playlist."}
          </p>
        )}
      </div>
    </div>
  );
}

/** Rename and delete, for your own playlists. */
function PlaylistMenu({ playlist }: { playlist: Playlist }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState(playlist.name);
  const [description, setDescription] = useState(playlist.description);
  const anchor = useRef<HTMLDivElement>(null);
  const navigate = useUI((s) => s.navigate);
  const close = () => {
    setOpen(false);
    setEditing(false);
    setConfirming(false);
  };
  const save = () => {
    if (name.trim()) useLibrary.getState().renamePlaylist(playlist.id, name.trim(), description.trim());
    close();
  };

  return (
    <div ref={anchor} className="relative">
      <IconButton
        icon="more"
        label="More options"
        variant="glass"
        size={36}
        active={open}
        onClick={() => {
          setName(playlist.name);
          setDescription(playlist.description);
          setOpen((o) => !o);
        }}
      />
      <Popover open={open} onClose={close} anchor={anchor} className="top-[calc(100%+10px)] left-0 w-[300px] p-2">
        {editing ? (
          <form
            className="flex flex-col gap-2 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <label htmlFor="playlist-name" className="text-[11px] font-medium tracking-[0.12em] text-fg-3 uppercase">
              Name
            </label>
            <input id="playlist-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} className="h-9 rounded-[9px] border border-hairline bg-transparent px-3 text-[13.5px] text-fg outline-none focus:border-accent" />
            <label htmlFor="playlist-description" className="mt-1 text-[11px] font-medium tracking-[0.12em] text-fg-3 uppercase">
              Description
            </label>
            <input id="playlist-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" className="h-9 rounded-[9px] border border-hairline bg-transparent px-3 text-[13.5px] text-fg outline-none focus:border-accent" />
            <div className="mt-2 flex justify-end gap-2">
              <PillButton onClick={close}>Cancel</PillButton>
              <PillButton type="submit" variant="solid" disabled={!name.trim()}>
                Save
              </PillButton>
            </div>
          </form>
        ) : confirming ? (
          <div className="p-2">
            <p className="text-[13.5px] font-medium text-fg">Delete “{playlist.name}”?</p>
            <p className="mt-1 text-[12.5px] text-fg-2">The songs stay in your library.</p>
            <div className="mt-4 flex justify-end gap-2">
              <PillButton onClick={() => setConfirming(false)}>Cancel</PillButton>
              <PillButton
                variant="solid"
                onClick={() => {
                  useLibrary.getState().deletePlaylist(playlist.id);
                  close();
                  navigate({ name: "library", tab: "playlists" });
                }}
              >
                Delete
              </PillButton>
            </div>
          </div>
        ) : (
          <>
            <MenuRow icon="list" onClick={() => setEditing(true)}>
              Rename
            </MenuRow>
            <MenuRow icon="plus" onClick={() => (usePlayer.getState().addToQueue(playlist.trackIds), close())}>
              Add to queue
            </MenuRow>
            <MenuRow icon="close" onClick={() => setConfirming(true)}>
              Delete playlist
            </MenuRow>
          </>
        )}
      </Popover>
    </div>
  );
}

function MenuRow({ icon, onClick, children }: { icon: "list" | "plus" | "close"; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className="flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[13.5px] font-medium text-fg transition-colors hover:bg-hover">
      <Icon name={icon} size={16} className="text-fg-2" />
      {children}
    </button>
  );
}
