import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, useVelocity } from "framer-motion";
import { clamp, cx } from "@/lib/cx";
import { spring } from "@/styles/motion";
import { Glass } from "@/components/glass/Glass";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";

// ---------------------------------------------------------------------------
// Liquid slider: 3px rail, luminous fill, knob that appears on hover and
// stretches with drag speed like a bead of liquid.

interface SliderProps {
  value: number; // 0..1
  onCommit: (v: number) => void;
  onChange?: (v: number | null) => void; // live value while dragging, null on release
  label: string;
  valueText?: (v: number) => string;
  step?: number;
  knob?: "hover" | "always";
  className?: string;
}

export function Slider({ value, onCommit, onChange, label, valueText, step = 0.02, knob = "hover", className }: SliderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? value;

  const x = useMotionValue(0);
  const velocity = useVelocity(x);
  const stretch = useSpring(useTransform(velocity, (v) => 1 + Math.min(Math.abs(v) / 2200, 0.55)), { stiffness: 520, damping: 26 });

  const ratio = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return clamp((clientX - r.left) / r.width);
  };

  const update = (r: number) => {
    setDrag(r);
    onChange?.(r);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    x.jump(e.clientX);
    update(ratio(e.clientX));
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    x.set(e.clientX);
    update(ratio(e.clientX));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    const r = ratio(e.clientX);
    setDrag(null);
    onChange?.(null);
    onCommit(r);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const delta = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step }[e.key];
    if (delta !== undefined) onCommit(clamp(value + delta));
    else if (e.key === "Home") onCommit(0);
    else if (e.key === "End") onCommit(1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const pct = `${shown * 100}%`;
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shown * 100)}
      aria-valuetext={valueText?.(shown)}
      data-dragging={drag !== null}
      data-knob={knob}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onKeyDown={onKey}
      className={cx("slider relative flex h-5 cursor-pointer touch-none items-center", className)}
    >
      <div className="slider-rail relative w-full rounded-full">
        <div className="progress-fill absolute inset-y-0 left-0 overflow-hidden rounded-full" style={{ width: pct }}>
          <span className="progress-surface" />
        </div>
      </div>
      <motion.span className="slider-knob" style={{ left: pct, scaleX: stretch }} />
    </div>
  );
}

// ---------------------------------------------------------------------------

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx("toggle", checked && "is-on")}
    >
      <motion.span layout transition={spring.snappy} className="toggle-knob" />
    </button>
  );
}

// ---------------------------------------------------------------------------

interface Option<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

/** Compact segmented control on thin glass. */
export function Segmented<T extends string>({ id, value, options, onChange, disabled }: { id: string; value: T; options: Option<T>[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" data-glass="" className={cx("glass glass-thin inline-flex gap-0.5 rounded-[10px] p-[3px]", disabled && "pointer-events-none opacity-50")}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.icon ? o.label : undefined}
            title={o.icon ? o.label : undefined}
            onClick={() => onChange(o.value)}
            className={cx("relative flex h-7 items-center justify-center rounded-[8px] px-3 text-[12.5px] font-medium transition-colors", on ? "text-fg" : "text-fg-2 hover:text-fg")}
          >
            {on && <motion.span layoutId={`seg-${id}`} transition={spring.snappy} className="seg-indicator absolute inset-0 rounded-[8px]" />}
            <span className="relative">{o.icon ? <Icon name={o.icon} size={16} /> : o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Text tabs with a sliding underline, for page-level sections. */
export function Tabs<T extends string>({ id, value, options, onChange }: { id: string; value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex items-center gap-7">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cx("relative pb-2 text-[15px] font-medium transition-colors", on ? "text-fg" : "text-fg-3 hover:text-fg-2")}
          >
            {o.label}
            {on && <motion.span layoutId={`tabs-${id}`} transition={spring.soft} className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-accent" />}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------

/**
 * Floating glass popover. It reveals its material through a CSS variable rather
 * than opacity, so the backdrop blur stays live during the entrance.
 */
export function Popover({
  open,
  onClose,
  anchor,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchor?: RefObject<HTMLElement | null>;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: globalThis.PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor?.current?.contains(t)) onClose();
    };
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, anchor]);

  return (
    <AnimatePresence>
      {open && (
        <Glass
          ref={ref}
          depth="float"
          initial={{ "--reveal": 0, y: 8, scale: 0.98 } as never}
          animate={{ "--reveal": 1, y: 0, scale: 1 } as never}
          exit={{ "--reveal": 0, y: 6, scale: 0.98 } as never}
          transition={spring.snappy}
          className={cx("popover absolute z-50 rounded-[14px]", className)}
        >
          {children}
        </Glass>
      )}
    </AnimatePresence>
  );
}
