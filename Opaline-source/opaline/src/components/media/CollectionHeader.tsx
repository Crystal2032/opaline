import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import type { CoverSpec } from "@/music/types";
import { fadeRise, stagger } from "@/styles/motion";
import { Artwork } from "./Artwork";

interface Props {
  spec: CoverSpec;
  layoutId: string;
  eyebrow: string;
  title: string;
  description?: string;
  byline: ReactNode;
  actions: ReactNode;
}

/**
 * Album / playlist header. The artwork arrives from the card that opened it;
 * a soft glow in the collection's own colors sits behind it.
 */
export function CollectionHeader({ spec, layoutId, eyebrow, title, description, byline, actions }: Props) {
  const [a, b, c] = spec.palette;
  return (
    <header className="relative px-10 pt-8 pb-9">
      <div aria-hidden="true" className="collection-glow" style={{ "--c1": a, "--c2": b, "--c3": c } as CSSProperties} />
      <div className="relative flex items-end gap-9">
        <Artwork spec={spec} layoutId={layoutId} radius={20} className="collection-art size-[clamp(196px,16.5vw,252px)] shrink-0" />
        <motion.div variants={stagger(0.05, 0.12)} initial="hidden" animate="show" className="min-w-0 pb-1">
          <motion.div variants={fadeRise} className="text-[12px] font-medium tracking-[0.14em] text-fg-3 uppercase">
            {eyebrow}
          </motion.div>
          <motion.h1 variants={fadeRise} className="mt-3 text-[clamp(34px,3.7vw,58px)] leading-[1.02] font-semibold tracking-[-0.032em] text-balance text-fg">
            {title}
          </motion.h1>
          {description && (
            <motion.p variants={fadeRise} className="mt-3 max-w-[60ch] text-[14.5px] text-fg-2">
              {description}
            </motion.p>
          )}
          <motion.div variants={fadeRise} className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-fg-2">
            {byline}
          </motion.div>
        </motion.div>
      </div>
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.2 } }} className="relative mt-8 flex items-center gap-2.5">
        {actions}
      </motion.div>
    </header>
  );
}
