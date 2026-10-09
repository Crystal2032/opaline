import { useUI, useRoute } from "@/stores/uiStore";
import { useLibrary } from "@/stores/libraryStore";
import { isDesktop, nativeWindow } from "@/services/window";
import { IconButton } from "@/components/glass/Glass";
import { Icon, Logo } from "@/components/ui/Icon";

/** Custom Windows title bar. Empty areas drag the window; double-click maximizes. */
export function TitleBar() {
  const canBack = useUI((s) => s.cursor > 0 || s.nowPlaying);
  const canForward = useUI((s) => s.cursor < s.history.length - 1);
  const back = useUI((s) => s.back);
  const forward = useUI((s) => s.forward);
  const nowPlaying = useUI((s) => s.nowPlaying);
  const closeNowPlaying = useUI((s) => s.closeNowPlaying);
  const scrolled = useUI((s) => s.scrolled);

  return (
    <header data-tauri-drag-region className="absolute inset-x-0 top-0 z-40 flex h-[var(--titlebar-h)] items-stretch">
      <div data-tauri-drag-region className="flex w-[var(--sidebar-w)] shrink-0 items-center gap-2.5 pl-5">
        <Logo />
        <span data-tauri-drag-region className="text-[13.5px] font-semibold tracking-[-0.01em] text-fg">
          Opaline
        </span>
      </div>

      <div data-tauri-drag-region className="relative flex min-w-0 flex-1 items-center">
        <div className="titlebar-material" data-on={scrolled && !nowPlaying} />
        <div className="relative flex items-center gap-1 pl-5">
          {nowPlaying ? (
            <IconButton icon="chevronDown" label="Close Now Playing" onClick={closeNowPlaying} />
          ) : (
            <>
              <IconButton icon="chevronLeft" label="Back" disabled={!canBack} onClick={back} className="disabled:pointer-events-none disabled:opacity-35" />
              <IconButton icon="chevronRight" label="Forward" disabled={!canForward} onClick={forward} className="disabled:pointer-events-none disabled:opacity-35" />
            </>
          )}
        </div>
        <div data-tauri-drag-region className="relative flex min-w-0 flex-1 justify-center px-6">
          <CommandSearch />
        </div>
        <WindowControls />
      </div>
    </header>
  );
}

function CommandSearch() {
  const query = useUI((s) => s.query);
  const setQuery = useUI((s) => s.setQuery);
  const navigate = useUI((s) => s.navigate);
  const route = useRoute();
  const addRecent = useLibrary((s) => s.addRecentSearch);
  const nowPlaying = useUI((s) => s.nowPlaying);

  const toSearch = () => {
    if (route.name !== "search" || nowPlaying) navigate({ name: "search" });
  };

  return (
    <label data-glass="" className="search-field glass glass-thin flex h-9 w-full max-w-[440px] cursor-text items-center gap-2.5 rounded-[11px] pr-2 pl-3 text-fg-2">
      <Icon name="search" size={16} />
      <input
        id="command-search"
        value={query}
        placeholder="Search songs, artists, albums"
        spellCheck={false}
        autoComplete="off"
        onFocus={toSearch}
        onChange={(e) => {
          setQuery(e.target.value);
          toSearch();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && query.trim()) addRecent(query.trim());
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none"
      />
      {query ? (
        <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="grid size-6 place-items-center rounded-full text-fg-3 hover:bg-hover hover:text-fg">
          <Icon name="close" size={14} />
        </button>
      ) : (
        <kbd className="rounded-[5px] border border-hairline px-1.5 py-px font-mono text-[10.5px] text-fg-3">Ctrl K</kbd>
      )}
    </label>
  );
}

/** Windows 11 caption buttons: 46px wide, full title bar height, red close. */
function WindowControls() {
  const maximized = useUI((s) => s.maximized);
  const setMaximized = useUI((s) => s.setMaximized);
  const setHidden = useUI((s) => s.setWindowHidden);
  const native = isDesktop();

  return (
    <div className="relative flex h-full shrink-0">
      <button type="button" aria-label="Minimize" className="caption-btn" onClick={() => (native ? void nativeWindow.minimize() : setHidden("minimized"))}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M0 5.5h10" stroke="currentColor" />
        </svg>
      </button>
      <button type="button" aria-label={maximized ? "Restore" : "Maximize"} className="caption-btn" onClick={() => (native ? void nativeWindow.toggleMaximize() : setMaximized(!maximized))}>
        {maximized ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden="true">
            <rect x="0.5" y="2.5" width="7" height="7" rx="1" />
            <path d="M2.5 2.5V1.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden="true">
            <rect x="0.5" y="0.5" width="9" height="9" rx="1.2" />
          </svg>
        )}
      </button>
      <button type="button" aria-label="Close" className="caption-btn caption-close" onClick={() => (native ? void nativeWindow.close() : setHidden("closed"))}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" stroke="currentColor" strokeWidth="1.05" />
        </svg>
      </button>
    </div>
  );
}
