// Bridge to the native window. Works with the Electron shell (portable exe),
// the Tauri shell, and a plain browser (dev preview), where it is simulated.

type TauriWindow = import("@tauri-apps/api/window").Window;

interface OpalineHost {
  minimize(): Promise<void>;
  toggleMaximize(): Promise<void>;
  close(): Promise<void>;
  isMaximized(): Promise<boolean>;
  setMaterial(m: string): Promise<void>;
  onMaximized(cb: (v: boolean) => void): () => void;
}

const host = () => (window as unknown as { opalineHost?: OpalineHost }).opalineHost;

export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
export const isElectron = () => typeof window !== "undefined" && !!host();
/** True inside any native shell, false in a browser tab. */
export const isDesktop = () => isTauri() || isElectron();

let current: Promise<TauriWindow> | null = null;
const tauriWindow = () => (current ??= import("@tauri-apps/api/window").then((m) => m.getCurrentWindow()));

export const nativeWindow = {
  async minimize() {
    if (isElectron()) await host()!.minimize();
    else if (isTauri()) await (await tauriWindow()).minimize();
  },
  async toggleMaximize() {
    if (isElectron()) await host()!.toggleMaximize();
    else if (isTauri()) await (await tauriWindow()).toggleMaximize();
  },
  async close() {
    if (isElectron()) await host()!.close();
    else if (isTauri()) await (await tauriWindow()).close();
  },
  async isMaximized() {
    if (isElectron()) return host()!.isMaximized();
    return isTauri() ? (await tauriWindow()).isMaximized() : false;
  },
  /** Calls back whenever the window is maximized, restored or resized. */
  async onResized(cb: () => void) {
    if (isElectron()) return host()!.onMaximized(() => cb());
    if (!isTauri()) return () => {};
    return (await tauriWindow()).onResized(cb);
  },
  /** Windows 11 system backdrop. "ambient" leaves Opaline's own sheet. */
  async setMaterial(material: "ambient" | "acrylic" | "mica") {
    if (isElectron()) return host()!.setMaterial(material);
    if (!isTauri()) return;
    const { Effect } = await import("@tauri-apps/api/window");
    const win = await tauriWindow();
    if (material === "ambient") await win.clearEffects();
    else await win.setEffects({ effects: [material === "mica" ? Effect.Mica : Effect.Acrylic] });
  },
};

/** WebView2 and Electron are Chromium, which supports SVG filters inside backdrop-filter. */
export const supportsBackdropSvgFilters = () => {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  return !!brands?.some((b) => /Chromium|Edge|Chrome/.test(b.brand));
};
