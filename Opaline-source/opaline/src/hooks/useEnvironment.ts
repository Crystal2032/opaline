import { useEffect, type RefObject } from "react";
import { usePlayer, useCurrentTrack } from "@/stores/playerStore";
import { coverForAlbum, useCatalog } from "@/stores/catalogStore";
import { useSettings } from "@/stores/settingsStore";
import { useUI } from "@/stores/uiStore";
import { loadCover } from "@/services/coverArt";
import { hexToRgb, toAmbient } from "@/services/palette";
import { nativeWindow, supportsBackdropSvgFilters } from "@/services/window";

/**
 * Cursor-driven light. Sets the window-wide light direction and bloom
 * position, the local specular point on the glass under the pointer, and
 * the parallax offset of the artwork under the pointer.
 */
export function usePointerLight(windowRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    let last: PointerEvent | null = null;
    let parallax: HTMLElement | null = null;

    const apply = () => {
      frame = 0;
      const e = last;
      const win = windowRef.current?.getBoundingClientRect();
      if (!e || !win) return;
      const x = e.clientX - win.left;
      const y = e.clientY - win.top;
      root.style.setProperty("--gx", ((x / win.width) * 2 - 1).toFixed(3));
      root.style.setProperty("--gy", ((y / win.height) * 2 - 1).toFixed(3));
      root.style.setProperty("--cx", `${x.toFixed(1)}px`);
      root.style.setProperty("--cy", `${y.toFixed(1)}px`);

      const target = e.target instanceof Element ? e.target : null;
      const glass = target?.closest<HTMLElement>("[data-glass]");
      if (glass) {
        const r = glass.getBoundingClientRect();
        glass.style.setProperty("--lx", `${(e.clientX - r.left).toFixed(1)}px`);
        glass.style.setProperty("--ly", `${(e.clientY - r.top).toFixed(1)}px`);
      }

      const art = target?.closest<HTMLElement>("[data-parallax]") ?? null;
      if (parallax && parallax !== art) {
        parallax.style.setProperty("--pxn", "0");
        parallax.style.setProperty("--pyn", "0");
      }
      parallax = art;
      if (art) {
        const r = art.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width;
        const ny = (e.clientY - r.top) / r.height;
        art.style.setProperty("--px", `${(nx * 100).toFixed(1)}%`);
        art.style.setProperty("--py", `${(ny * 100).toFixed(1)}%`);
        art.style.setProperty("--pxn", (nx * 2 - 1).toFixed(3));
        art.style.setProperty("--pyn", (ny * 2 - 1).toFixed(3));
      }
    };

    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [windowRef]);
}

/** Ambient light follows the dominant colors of the playing album's artwork. */
export function useAmbientLight() {
  const track = useCurrentTrack();
  const album = useCatalog((c) => (track ? c.albums[track.albumId] : undefined));
  useEffect(() => {
    if (!album) return;
    let alive = true;
    void loadCover(coverForAlbum(album)).then(({ palette }) => {
      if (!alive) return;
      const colors = [...palette, ...album.palette.map(hexToRgb)].slice(0, 4);
      colors.forEach((c, i) => document.documentElement.style.setProperty(`--amb-${i + 1}`, toAmbient(c)));
    });
    return () => {
      alive = false;
    };
  }, [album]);
}

/** A faint refraction wave from the point of contact on any [data-ripple] element. */
export function useOpticRipple() {
  const reduced = useSettings((s) => s.reducedMotion);
  useEffect(() => {
    if (reduced) return;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const host = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-ripple]") : null;
      if (!host) return;
      const r = host.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const size = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
      const wave = document.createElement("span");
      wave.className = "optic-ripple";
      wave.style.setProperty("--rx", `${x}px`);
      wave.style.setProperty("--ry", `${y}px`);
      wave.style.setProperty("--rs", `${size}px`);
      host.appendChild(wave);
      const remove = () => wave.remove();
      wave.addEventListener("animationend", remove, { once: true });
      setTimeout(remove, 1000);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [reduced]);
}

/** Applies appearance settings to the document and the native window. */
export function useAppearance() {
  const s = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (s.theme === "system") root.removeAttribute("data-theme");
    else root.dataset.theme = s.theme;
    root.style.setProperty("--glass-k", String(s.glassIntensity));
    root.classList.toggle("reduce-transparency", s.reduceTransparency);
    root.classList.toggle("ambient-off", !s.ambientLight);
    root.classList.toggle("reduced-motion", s.reducedMotion);
    root.classList.toggle("fx-hq", s.refraction && supportsBackdropSvgFilters());
  }, [s.theme, s.glassIntensity, s.reduceTransparency, s.ambientLight, s.reducedMotion, s.refraction]);

  useEffect(() => {
    void nativeWindow.setMaterial(s.windowMaterial).catch(() => undefined);
  }, [s.windowMaterial]);
}

/** Keeps the maximized state in sync with the native window. */
export function useWindowState() {
  const setMaximized = useUI((s) => s.setMaximized);
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    const sync = () => void nativeWindow.isMaximized().then((m) => setMaximized(m));
    sync();
    void nativeWindow.onResized(sync).then((u) => (unlisten = u));
    return () => unlisten?.();
  }, [setMaximized]);
}

export function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      const player = usePlayer.getState();
      const ui = useUI.getState();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && (e.key === "k" || e.key === "f")) {
        e.preventDefault();
        document.getElementById("command-search")?.focus();
        return;
      }
      if (e.key === "Escape") {
        if (typing) (e.target as HTMLElement).blur();
        else if (ui.nowPlaying) ui.closeNowPlaying();
        else if (ui.queueOpen) ui.toggleQueue(false);
        return;
      }
      if (typing) return;
      if (e.key === " " && !(e.target instanceof HTMLButtonElement) && (e.target as HTMLElement).getAttribute?.("role") !== "slider") {
        e.preventDefault();
        player.toggle();
      } else if (mod && e.key === "ArrowRight") player.next();
      else if (mod && e.key === "ArrowLeft") player.prev();
      else if (e.altKey && e.key === "ArrowLeft") ui.back();
      else if (e.altKey && e.key === "ArrowRight") ui.forward();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
