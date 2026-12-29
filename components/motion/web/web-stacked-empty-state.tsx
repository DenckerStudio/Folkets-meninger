'use client';

/**
 * Adapted from 21st.dev Stacked Empty State (kokonutui).
 * @see https://21st.dev/@kokonutd/components/kokonut-stacked-empty-state
 * @license MIT — licenses/stacked-empty-state-LICENSE
 */

import { type LucideIcon, Inbox } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface StackedEmptyStateProps
  extends Omit<ComponentProps<"div">, "children" | "title"> {
  /** Drawn on the blue tile of the front card. */
  icon?: LucideIcon;
  title?: string;
  description?: ReactNode;
  /** Buttons, primary first. Leave out for the demo's two. */
  actions?: ReactNode;
  className?: string;
}

const BACK_CARD =
  "absolute top-4 h-[78px] w-[128px] rounded-xl border border-[color-mix(in_oklab,var(--foreground)_6%,transparent)] bg-[color-mix(in_oklab,var(--muted)_80%,transparent)] motion-safe:transition-[rotate,translate] motion-safe:duration-300 motion-safe:ease-out";

const DOT =
  "size-4 rounded-full bg-[color-mix(in_oklab,var(--muted)_70%,transparent)] ring-2 ring-card";

const LINE = "h-2 rounded-full bg-[color-mix(in_oklab,var(--muted)_55%,transparent)]";

/**
 * A blank post on top of two others, fanned out like one post going to
 * several accounts. The back cards spread a little further on hover.
 */
function StackedCards({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div aria-hidden="true" className="relative h-[104px] w-[208px]">
      <div
        className={cn(
          BACK_CARD,
          "left-1 -rotate-6 group-hover/empty:-translate-x-1 group-hover/empty:-rotate-9"
        )}
      />
      <div
        className={cn(
          BACK_CARD,
          "right-1 rotate-6 group-hover/empty:translate-x-1 group-hover/empty:rotate-9"
        )}
      />
      <div className="absolute top-0 left-1/2 flex h-[96px] w-[144px] -translate-x-1/2 flex-col justify-between rounded-xl border border-dashed border-border bg-card p-3 group-hover/empty:-translate-y-0.5 motion-safe:transition-[translate] motion-safe:duration-300 motion-safe:ease-out">
        <div className="flex items-center justify-between">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <Icon className="size-4" strokeWidth={2.5} />
          </span>
          <span className="flex -space-x-1.5">
            <span className={DOT} />
            <span className={DOT} />
            <span className={DOT} />
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={cn(LINE, "w-20")} />
          <span className={cn(LINE, "w-12")} />
        </div>
      </div>
    </div>
  );
}

/** The stacked-card drawing, a title, one line of copy and the actions. */
export function WebStackedEmptyState({
  icon = Inbox,
  title,
  description = "Det er ikke noe å vise her ennå.",
  actions,
  className,
  ...props
}: StackedEmptyStateProps) {
  return (
    <div
      {...props}
      className={cn(
        "group/empty flex flex-col items-center justify-center px-4 text-center",
        className
      )}
    >
      <StackedCards icon={icon} />
      {title ? (
        <p className="mt-5 font-medium text-[15px] text-foreground">{title}</p>
      ) : null}
      <p className="mt-1 max-w-sm text-balance text-[13.5px] text-muted-foreground">
        {description}
      </p>
      {actions ? <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{actions}</div> : null}
    </div>
  );
}