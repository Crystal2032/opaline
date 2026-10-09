import { useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePointerLight } from "@/hooks/useEnvironment";
import { useUI } from "@/stores/uiStore";
import { isDesktop } from "@/services/window";
import { spring } from "@/styles/motion";
import { Glass } from "@/components/glass/Glass";
import { Logo } from "@/components/ui/Icon";

/**
 * The window is the glass. Layers, back to front: (browser only) a blur of
 * the desktop, ambient album light, cursor bloom, grain, then the app, then
 * the window's own rim.
 */
export function WindowFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  usePointerLight(ref);
  const maximized = useUI((s) => s.maximized);
  const hidden = useUI((s) => s.windowHidden);
  const browser = !isDesktop();

  return (
    <>
      {browser && <div className="desktop" />}
      <div className="window-viewport">
        <motion.div
          ref={ref}
          className="window"
          data-maximized={maximized}
          initial={false}
          animate={hidden ? { opacity: 0, scale: 0.94, y: 48 } : { opacity: 1, scale: 1, y: 0 }}
          transition={spring.glide}
          style={{ pointerEvents: hidden ? "none" : undefined }}
        >
          {browser && <div className="window-backdrop" />}
          <div className="window-ambient" />
          <div className="window-bloom" />
          <div className="window-grain" />
          {children}
          <div className="window-rim" />
        </motion.div>
      </div>
      <GlassFilters />
      {browser && <TaskbarChip />}
    </>
  );
}

/** SVG filters referenced by the glass material in Chromium. */
function GlassFilters() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <filter id="opal-refract" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.011 0.017" numOctaves="2" seed="7" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="18" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/** Browser preview only: stands in for the Windows taskbar button. */
function TaskbarChip() {
  const hidden = useUI((s) => s.windowHidden);
  const setHidden = useUI((s) => s.setWindowHidden);
  return (
    <AnimatePresence>
      {hidden && (
        <motion.div
          className="fixed inset-x-0 bottom-6 z-10 flex justify-center"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={spring.soft}
        >
          <Glass depth="float" interactive className="rounded-full">
            <button type="button" onClick={() => setHidden(null)} className="flex h-11 items-center gap-2.5 pr-5 pl-3.5 text-[13px] font-medium text-fg">
              <Logo size={20} />
              {hidden === "closed" ? "Reopen Opaline" : "Opaline"}
            </button>
          </Glass>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
