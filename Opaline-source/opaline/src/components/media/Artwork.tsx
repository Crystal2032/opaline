import { useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import type { CoverSpec } from "@/music/types";
import { useCover } from "@/hooks/useCover";
import { cx } from "@/lib/cx";
import { spring } from "@/styles/motion";
import { Icon } from "@/components/ui/Icon";
import { Glass } from "@/components/glass/Glass";

interface ArtworkProps {
  spec: CoverSpec;
  layoutId?: string;
  radius?: number;
  parallax?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Cover art with a glass sheen. Shares its box across views through layoutId. */
export function Artwork({ spec, layoutId, radius = 12, parallax, className, style }: ArtworkProps) {
  const cover = useCover(spec);
  // Skip the fade when the image is already rendered, so shared transitions stay seamless.
  const [wasCached] = useState(() => !!cover);
  // A missing cover file falls back to the palette gradient.
  const [failed, setFailed] = useState<string>();
  return (
    <motion.div
      layoutId={layoutId}
      transition={spring.layout}
      data-parallax={parallax ? "" : undefined}
      className={cx("cover", className)}
      style={{ borderRadius: radius, ...style, ["--cover-fallback" as string]: `linear-gradient(135deg, ${spec.palette.join(", ")})` }}
    >
      {cover && failed !== cover.url && (
        <motion.img
          src={cover.url}
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(cover.url)}
          initial={wasCached ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45 }}
        />
      )}
      <span className="cover-sheen" />
    </motion.div>
  );
}

function PlayFab({ onClick, label }: { onClick: (e: MouseEvent) => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-glass=""
      data-ripple=""
      onClick={onClick}
      className="play-fab ripple-host glass glass-solid glass-interactive absolute right-2.5 bottom-2.5 grid size-10 place-items-center rounded-full"
    >
      <Icon name="play" size={16} />
    </button>
  );
}

interface CardProps {
  spec: CoverSpec;
  title: string;
  subtitle: string;
  layoutId?: string;
  round?: boolean;
  onOpen: () => void;
  onPlay?: () => void;
}

/** Album / playlist / artist card: the artwork is the card; metadata floats beneath. */
export function MediaCard({ spec, title, subtitle, layoutId, round, onOpen, onPlay }: CardProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className="media-card group relative flex min-w-0 flex-col"
    >
      <div className="media-lift relative">
        <Artwork spec={spec} layoutId={layoutId} radius={round ? 999 : 14} parallax className="aspect-square w-full" />
        {onPlay && (
          <PlayFab
            label={`Play ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
          />
        )}
      </div>
      <div className={cx("mt-3 min-w-0 px-0.5", round && "text-center")}>
        <div className="truncate text-[13.5px] font-medium text-fg">{title}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-fg-2">{subtitle}</div>
      </div>
    </div>
  );
}

/** Tall mix card with a floating glass label over the artwork. */
export function MixCard({ spec, title, subtitle, layoutId, onOpen, onPlay }: CardProps) {
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()} className="media-card group relative min-w-0">
      <div className="media-lift relative">
        <Artwork spec={spec} layoutId={layoutId} radius={20} parallax className="aspect-[4/5] w-full" />
        <Glass depth="thin" className="plate absolute inset-x-3 bottom-3 rounded-[14px] px-4 pt-3.5 pb-3.5">
          <div className="text-[10.5px] font-medium tracking-[0.16em] uppercase opacity-55">Mix</div>
          <div className="mt-1 font-serif text-[27px] leading-[1.02] tracking-[-0.01em]">{title}</div>
          <div className="mt-1.5 line-clamp-2 text-[12px] leading-snug opacity-60">{subtitle}</div>
        </Glass>
        {onPlay && (
          <button
            type="button"
            aria-label={`Play ${title}`}
            data-glass=""
            data-ripple=""
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
            className="play-fab ripple-host glass glass-solid glass-interactive absolute top-3 right-3 grid size-10 place-items-center rounded-full"
          >
            <Icon name="play" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function SectionHeader({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: { label: string; onClick: () => void }; children?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-fg">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-fg-2">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {children}
        {action && (
          <button type="button" onClick={action.onClick} className="text-[12.5px] font-medium text-fg-2 transition-colors hover:text-fg">
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}

export function Equalizer({ paused }: { paused: boolean }) {
  return (
    <span className="eq" data-paused={paused} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}
