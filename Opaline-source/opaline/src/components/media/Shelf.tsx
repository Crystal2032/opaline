import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion } from "framer-motion";
import { IconButton } from "@/components/glass/Glass";
import { SectionHeader } from "./Artwork";

/** A horizontally scrolling row that bleeds to the window edge. */
export function Shelf({ title, subtitle, itemWidth, children }: { title: string; subtitle?: string; itemWidth: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };
  useEffect(update, []);

  const page = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="group/shelf">
      <SectionHeader title={title} subtitle={subtitle}>
        <div className="flex gap-1.5 opacity-0 transition-opacity duration-200 group-hover/shelf:opacity-100">
          <IconButton icon="chevronLeft" label="Scroll left" variant="glass" size={30} iconSize={16} disabled={edges.start} onClick={() => page(-1)} className="disabled:opacity-40" />
          <IconButton icon="chevronRight" label="Scroll right" variant="glass" size={30} iconSize={16} disabled={edges.end} onClick={() => page(1)} className="disabled:opacity-40" />
        </div>
      </SectionHeader>
      <motion.div
        ref={ref}
        layoutScroll
        onScroll={update}
        className="shelf fade-x -mx-10 gap-6 px-10 pt-1 pb-5"
        style={{ gridAutoColumns: itemWidth, scrollPaddingLeft: 40, ["--fade-l" as string]: edges.start ? "0px" : "40px", ["--fade-r" as string]: edges.end ? "0px" : "72px" } as CSSProperties}
      >
        {children}
      </motion.div>
    </section>
  );
}
