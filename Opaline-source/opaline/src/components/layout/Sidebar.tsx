import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { coverForArtist, coverForPlaylist, useCatalog } from "@/stores/catalogStore";
import { useLibrary } from "@/stores/libraryStore";
import { libraryProviders } from "@/music/registry";
import { paletteFor } from "@/music/format";
import { useRoute, useUI, type LibraryTab, type Route } from "@/stores/uiStore";
import { cx } from "@/lib/cx";
import { spring } from "@/styles/motion";
import { Icon, type IconName } from "@/components/ui/Icon";
import { IconButton } from "@/components/glass/Glass";
import { Artwork } from "@/components/media/Artwork";

/** Which sidebar item a route lights up. */
function activeKey(route: Route): string {
  switch (route.name) {
    case "library":
      return route.tab ? `lib:${route.tab}` : "library";
    case "playlist":
      return route.id === "liked" ? "liked" : `playlist:${route.id}`;
    case "album":
      return "lib:albums";
    case "artist":
      return "lib:artists";
    default:
      return route.name;
  }
}

export function Sidebar() {
  const route = useRoute();
  const navigate = useUI((s) => s.navigate);
  const nowPlaying = useUI((s) => s.nowPlaying);
  const likedCount = useLibrary((s) => s.liked.length);
  const userPlaylists = useLibrary((s) => s.playlists);
  const name = useLibrary((s) => s.profileName);
  const songCount = useCatalog((c) => Object.keys(c.tracks).length);
  useCatalog((c) => c.albums); // playlist covers come from their albums
  const local = libraryProviders().length > 0;
  const active = nowPlaying ? "" : activeKey(route);

  const lib = (tab: LibraryTab) => () => navigate({ name: "library", tab });

  return (
    <aside className="pane relative z-10 flex h-full w-[var(--sidebar-w)] shrink-0 flex-col pt-[calc(var(--titlebar-h)+6px)] pb-[calc(var(--playerbar-h)+6px)]">
      <nav className="flex flex-col gap-0.5 px-3" aria-label="Main">
        <NavItem icon="home" label="Home" active={active === "home"} onClick={() => navigate({ name: "home" })} />
        <NavItem icon="search" label="Search" active={active === "search"} onClick={() => navigate({ name: "search" })} />
        <NavItem icon="library" label="Library" active={active === "library"} onClick={() => navigate({ name: "library" })} />
      </nav>

      <SidebarLabel>Your music</SidebarLabel>
      <nav className="flex flex-col gap-0.5 px-3" aria-label="Your music">
        <NavItem icon="heart" label="Liked Songs" meta={String(likedCount)} active={active === "liked"} onClick={() => navigate({ name: "playlist", id: "liked" })} />
        <NavItem icon="album" label="Albums" active={active === "lib:albums"} onClick={lib("albums")} />
        <NavItem icon="artist" label="Artists" active={active === "lib:artists"} onClick={lib("artists")} />
        <NavItem icon="playlist" label="Playlists" active={active === "lib:playlists"} onClick={lib("playlists")} />
      </nav>

      <SidebarLabel
        action={
          <IconButton
            icon="plus"
            label="New playlist"
            size={24}
            iconSize={15}
            onClick={() => void useLibrary.getState().createPlaylist().then((id) => navigate({ name: "playlist", id, from: `side-${id}` }))}
          />
        }
      >
        Playlists
      </SidebarLabel>
      <div className="scroll min-h-0 flex-1 px-3">
        {userPlaylists.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => navigate({ name: "playlist", id: p.id, from: `side-${p.id}` })}
            className={cx("nav-row flex h-11 w-full items-center gap-2.5 rounded-[9px] px-2 text-left", active === `playlist:${p.id}` && "is-active")}
          >
            <Artwork spec={coverForPlaylist(p)} layoutId={active === `playlist:${p.id}` ? undefined : `side-${p.id}`} radius={6} className="size-8 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-fg">{p.name}</span>
              <span className="block truncate text-[11.5px] text-fg-3">{p.trackIds.length} {p.trackIds.length === 1 ? "song" : "songs"}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mx-3 mt-2 flex items-center gap-2.5 border-t border-hairline px-2 pt-3">
        <Artwork spec={coverForArtist({ id: "me", name: name || "You", palette: paletteFor(`me:${name}`) })} radius={99} className="size-8 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium text-fg">{local ? name || "You" : "Mia Laurent"}</div>
          <div className="truncate text-[11.5px] text-fg-3">{local ? `This PC · ${songCount.toLocaleString()} songs` : "Premium · Lossless"}</div>
        </div>
        <IconButton icon="settings" label="Settings" active={active === "settings"} onClick={() => navigate({ name: "settings" })} />
      </div>
    </aside>
  );
}

function SidebarLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-6 mb-1.5 flex h-6 items-center justify-between pr-3 pl-5">
      <span className="text-[11px] font-medium tracking-[0.14em] text-fg-3 uppercase">{children}</span>
      {action}
    </div>
  );
}

function NavItem({ icon, label, meta, active, onClick }: { icon: IconName; label: string; meta?: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} className={cx("nav-row relative flex h-[34px] items-center gap-3 rounded-[9px] px-2.5 text-left", active && "is-active")}>
      {active && <motion.span layoutId="nav-active" transition={spring.snappy} className="nav-indicator absolute inset-0 rounded-[9px]" />}
      <Icon name={icon} size={18} className="nav-icon relative" />
      <span className="relative flex-1 truncate text-[13.5px] font-medium">{label}</span>
      {meta && <span className="relative font-mono text-[11px] text-fg-3 tabular-nums">{meta}</span>}
    </button>
  );
}
