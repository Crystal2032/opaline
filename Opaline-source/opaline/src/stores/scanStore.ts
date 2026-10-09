import { create } from "zustand";
import { localLibrary, type MusicFolder, type ScanProgress } from "@/music/providers/local/LocalMusicProvider";
import { music } from "@/music/registry";
import { isTauri } from "@/services/window";

/** Music folders on this PC and the state of the current scan. */
interface ScanState {
  available: boolean;
  folders: MusicFolder[];
  progress: ScanProgress | null;
  scanning: boolean;
  error: string | null;
  init: () => Promise<() => void>;
  pickFolders: () => Promise<void>;
  removeFolder: (id: number) => Promise<void>;
  rescan: () => Promise<void>;
}

/** Reloads the catalog at most this often while a scan is adding music. */
const LIVE_RELOAD_MS = 4000;

export const useScan = create<ScanState>()((set, get) => ({
  available: isTauri(),
  folders: [],
  progress: null,
  scanning: false,
  error: null,

  init: async () => {
    if (!isTauri()) return () => {};
    let lastReload = 0;
    const unlisten = await localLibrary.onScan((p) => {
      const scanning = p.phase !== "done" && p.phase !== "failed";
      set({ progress: p, scanning, error: p.error });
      const now = Date.now();
      if (!scanning || (p.phase === "reading" && now - lastReload > LIVE_RELOAD_MS && p.done > 0)) {
        lastReload = now;
        void music.reload("local");
        if (!scanning) void localLibrary.folders().then((folders) => set({ folders }));
      }
    });
    const folders = await localLibrary.folders();
    set({ folders });
    // Pick up changes made while the app was closed.
    if (folders.length) void get().rescan();
    return unlisten;
  },

  pickFolders: async () => {
    try {
      const before = get().folders.length;
      const folders = await localLibrary.pickFolders();
      set({ folders, error: null });
      if (folders.length !== before) await get().rescan();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  removeFolder: async (id) => {
    const folders = await localLibrary.removeFolder(id);
    set({ folders });
    await music.reload("local");
    // Songs also inside another added folder come back with a rescan.
    if (folders.length) await get().rescan();
  },

  rescan: async () => {
    const started = await localLibrary.scan();
    if (started) set({ scanning: true, error: null, progress: { phase: "discovering", done: 0, total: 0, added: 0, updated: 0, removed: 0, current: null, error: null } });
  },
}));
