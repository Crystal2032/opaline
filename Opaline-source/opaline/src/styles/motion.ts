import type { Transition, Variants } from "framer-motion";

// One motion vocabulary for the whole app. Durations land between 180 and 450ms.
export const spring = {
  snappy: { type: "spring", stiffness: 520, damping: 38, mass: 0.7 },
  soft: { type: "spring", stiffness: 320, damping: 32, mass: 0.9 },
  glide: { type: "spring", stiffness: 210, damping: 30, mass: 1 },
  layout: { type: "spring", stiffness: 300, damping: 34, mass: 0.9 },
} satisfies Record<string, Transition>;

export const ease = [0.22, 1, 0.36, 1] as const;

// Page change: the outgoing page drifts toward the viewer and fades,
// the incoming one settles back into place.
export const pageVariants: Variants = {
  initial: { opacity: 0, scale: 0.985, y: 10 },
  enter: { opacity: 1, scale: 1, y: 0, transition: { ...spring.glide, opacity: { duration: 0.32, ease } } },
  exit: { opacity: 0, scale: 1.012, y: -4, transition: { duration: 0.22, ease } },
};

export const fadeRise: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: spring.soft },
};

export const stagger = (step = 0.04, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: step, delayChildren: delay } },
});
