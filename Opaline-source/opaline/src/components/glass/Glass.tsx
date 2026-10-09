import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { cx } from "@/lib/cx";
import { Icon, type IconName } from "@/components/ui/Icon";

export type GlassDepth = "thin" | "thick" | "float" | "bar";

const depthClass: Record<GlassDepth, string> = {
  thin: "glass glass-thin",
  thick: "glass glass-thick",
  float: "glass glass-float",
  bar: "glass glass-thick glass-bar",
};

interface GlassProps extends HTMLMotionProps<"div"> {
  depth?: GlassDepth;
  interactive?: boolean;
  children?: ReactNode;
}

/**
 * A piece of glass. Thin glass is a single layer; thick, float and bar glass
 * add the refracting edge band. Place content directly inside.
 */
export const Glass = forwardRef<HTMLDivElement, GlassProps>(function Glass(
  { depth = "thin", interactive, className, children, ...rest },
  ref,
) {
  return (
    <motion.div ref={ref} data-glass="" className={cx(depthClass[depth], interactive && "glass-interactive", className)} {...rest}>
      {depth !== "thin" && <span className="glass-refract" aria-hidden="true" />}
      {children}
    </motion.div>
  );
});

type ButtonVariant = "ghost" | "glass" | "solid";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  variant?: ButtonVariant;
  size?: number;
  iconSize?: number;
  active?: boolean;
}

/** Round icon control. Ghost for toolbars, glass for secondary, solid for the one dominant action. */
export function IconButton({ icon, label, variant = "ghost", size = 32, iconSize = 18, active, className, style, children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-glass={variant === "ghost" ? undefined : ""}
      data-ripple=""
      className={cx(
        "ripple-host relative grid shrink-0 place-items-center rounded-full",
        variant === "ghost" && "icon-ghost",
        variant === "glass" && "glass glass-thin glass-interactive text-fg",
        variant === "solid" && "glass glass-solid glass-interactive",
        active && "is-active",
        className,
      )}
      style={{ width: size, height: size, ...style }}
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
      {children}
    </button>
  );
}

interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  variant?: "glass" | "solid";
}

/** Text button with an optional icon, used for page actions. */
export function PillButton({ icon, variant = "glass", className, children, ...rest }: PillButtonProps) {
  return (
    <button
      type="button"
      data-glass=""
      data-ripple=""
      className={cx(
        "ripple-host glass glass-interactive inline-flex h-9 items-center gap-2 rounded-full px-4 text-[13px] font-medium",
        variant === "glass" ? "glass-thin text-fg" : "glass-solid",
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}
