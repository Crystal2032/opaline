// Startup: register providers, load the catalog and the listener's data,
// restore the player, and start playback and library watching.

import { useLibrary } from "@/stores/libraryStore";
import { useScan } from "@/stores/scanStore";
import { isTauri } from "@/services/window";
import { registerProvider, music } from "./registry";
import { LocalMusicProvider } from "./providers/local/LocalMusicProvider";
import { MockMusicProvider } from "./providers/mock/MockMusicProvider";
import { restorePlayer, startPlayback } from "./audio/playback";

let started: Promise<void> | null = null;

/** Runs once for the life of the window. */
export function bootstrap() {
  return (started ??= run());
}

async function run() {
  // The desktop app plays your files; the browser preview plays the sample catalog.
  // Streaming providers register here too, next to these.
  if (isTauri()) registerProvider(new LocalMusicProvider());
  else registerProvider(new MockMusicProvider());

  await Promise.all([music.loadAll(), useLibrary.getState().hydrate()]);
  restorePlayer(useLibrary.getState().kv);
  startPlayback();
  await useScan.getState().init();
}
