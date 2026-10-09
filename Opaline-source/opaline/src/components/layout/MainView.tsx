import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { routeKey, useRoute, useUI, type Route } from "@/stores/uiStore";
import { pageVariants } from "@/styles/motion";
import { HomePage } from "@/pages/HomePage";
import { SearchPage } from "@/pages/SearchPage";
import { LibraryPage } from "@/pages/LibraryPage";
import { AlbumPage } from "@/pages/AlbumPage";
import { PlaylistPage } from "@/pages/PlaylistPage";
import { ArtistPage } from "@/pages/ArtistPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { QueuePanel } from "./QueuePanel";

function renderPage(route: Route) {
  switch (route.name) {
    case "home":
      return <HomePage />;
    case "search":
      return <SearchPage />;
    case "library":
      return <LibraryPage tab={route.tab ?? "playlists"} />;
    case "album":
      return <AlbumPage id={route.id} from={route.from} />;
    case "playlist":
      return <PlaylistPage id={route.id} from={route.from} />;
    case "artist":
      return <ArtistPage id={route.id} from={route.from} />;
    case "settings":
      return <SettingsPage />;
  }
}

/**
 * Pages cross-fade with a small depth move. Each page is its own scroll
 * container, so both can be on screen at once and shared artwork can travel
 * between them.
 */
export function MainView() {
  const route = useRoute();
  return (
    <main className="relative h-full min-w-0 flex-1">
      <AnimatePresence initial={false}>
        <PageScroll key={routeKey(route)}>{renderPage(route)}</PageScroll>
      </AnimatePresence>
      <QueuePanel />
    </main>
  );
}

function PageScroll({ children }: { children: ReactNode }) {
  const setScrolled = useUI((s) => s.setScrolled);
  return (
    <motion.div
      layoutScroll
      variants={pageVariants}
      initial="initial"
      animate="enter"
      exit="exit"
      onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 6)}
      className="page scroll absolute inset-0 pt-[var(--titlebar-h)] pb-[calc(var(--playerbar-h)+48px)]"
    >
      {children}
    </motion.div>
  );
}
