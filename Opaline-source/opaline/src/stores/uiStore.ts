import { create } from "zustand";

export type LibraryTab = "playlists" | "albums" | "artists" | "songs";
export type NowPlayingTab = "lyrics" | "next" | "credits";
export type WindowHidden = null | "minimized" | "closed";

export type Route =
  | { name: "home" }
  | { name: "search" }
  | { name: "library"; tab?: LibraryTab }
  | { name: "album"; id: string; from?: string }
  | { name: "playlist"; id: string; from?: string }
  | { name: "artist"; id: string; from?: string }
  | { name: "settings" };

/** Identity of a page for transitions; library tabs switch in place. */
export const routeKey = (r: Route) => ("id" in r ? `${r.name}:${r.id}` : r.name);

interface UIState {
  history: Route[];
  cursor: number;
  query: string;
  queueOpen: boolean;
  nowPlaying: boolean;
  nowPlayingTab: NowPlayingTab;
  scrolled: boolean;
  maximized: boolean;
  windowHidden: WindowHidden;
  navigate: (route: Route) => void;
  replace: (route: Route) => void;
  back: () => void;
  forward: () => void;
  setQuery: (q: string) => void;
  toggleQueue: (open?: boolean) => void;
  openNowPlaying: (tab?: NowPlayingTab) => void;
  closeNowPlaying: () => void;
  setNowPlayingTab: (tab: NowPlayingTab) => void;
  setScrolled: (s: boolean) => void;
  setMaximized: (m: boolean) => void;
  setWindowHidden: (h: WindowHidden) => void;
}

export const useUI = create<UIState>()((set, get) => ({
  history: [{ name: "home" }],
  cursor: 0,
  query: "",
  queueOpen: false,
  nowPlaying: false,
  nowPlayingTab: "lyrics",
  scrolled: false,
  maximized: false,
  windowHidden: null,

  navigate: (route) => {
    const { history, cursor } = get();
    const current = history[cursor];
    set({ nowPlaying: false });
    if (routeKey(current) === routeKey(route)) {
      if (route.name === "library") get().replace(route);
      return;
    }
    set({ history: [...history.slice(0, cursor + 1), route], cursor: cursor + 1, scrolled: false });
  },
  replace: (route) =>
    set((s) => {
      const history = [...s.history];
      history[s.cursor] = route;
      return { history };
    }),
  back: () => set((s) => (s.nowPlaying ? { nowPlaying: false } : { cursor: Math.max(0, s.cursor - 1), scrolled: false })),
  forward: () => set((s) => ({ cursor: Math.min(s.history.length - 1, s.cursor + 1), scrolled: false })),
  setQuery: (query) => set({ query }),
  toggleQueue: (open) => set((s) => ({ queueOpen: open ?? !s.queueOpen })),
  openNowPlaying: (tab) => set((s) => ({ nowPlaying: true, nowPlayingTab: tab ?? s.nowPlayingTab })),
  closeNowPlaying: () => set({ nowPlaying: false }),
  setNowPlayingTab: (nowPlayingTab) => set({ nowPlayingTab }),
  setScrolled: (scrolled) => {
    if (get().scrolled !== scrolled) set({ scrolled });
  },
  setMaximized: (maximized) => set({ maximized }),
  setWindowHidden: (windowHidden) => set({ windowHidden }),
}));

export const useRoute = () => useUI((s) => s.history[s.cursor]);
