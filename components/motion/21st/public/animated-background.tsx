'use client';

/**
 * Adapted from 21st.dev Animated Background (motion-primitives / ibelick).
 * @see https://21st.dev/@ibelick/components/animated-background
 * @license MIT — licenses/animated-background-LICENSE
 */

import { cn } from '@/lib/utils';
import { AnimatePresence, Transition, motion } from 'motion/react';
import { Children, cloneElement, type ReactElement, useId, useState } from 'react';

type AnimatedBackgroundChild = ReactElement<{
  'data-id': string;
  className?: string;
  children?: React.ReactNode;
}>;

export type AnimatedBackgroundProps = {
  children: AnimatedBackgroundChild | AnimatedBackgroundChild[];
  /** Controlled active id; when omitted, selection is managed internally. */
  value?: string | null;
  onValueChange?: (newActiveId: string | null) => void;
  className?: string;
  transition?: Transition;
  enableHover?: boolean;
};

export function AnimatedBackground({
  children,
  value,
  onValueChange,
  className,
  transition,
  enableHover = false,
}: AnimatedBackgroundProps) {
  const [internalId, setInternalId] = useState<string | null>(null);
  const uniqueId = useId();
  const isControlled = value !== undefined;
  const activeId = isControlled ? value : internalId;

  const handleSetActiveId = (id: string | null) => {
    if (!isControlled) {
      setInternalId(id);
    }
    onValueChange?.(id);
  };

  return Children.map(children, (child: AnimatedBackgroundChild, index) => {
    const id = child.props['data-id'];

    const interactionProps = enableHover
      ? {
          onMouseEnter: () => handleSetActiveId(id),
          onMouseLeave: () => handleSetActiveId(null),
        }
      : {
          onClick: () => handleSetActiveId(id),
        };

    return cloneElement(
      child,
      {
        key: index,
        className: cn('relative inline-flex', child.props.className),
        'data-checked': activeId === id ? 'true' : 'false',
        ...interactionProps,
      } as Record<string, unknown>,
      <>
        <AnimatePresence initial={false}>
          {activeId === id && (
            <motion.div
              layoutId={`background-${uniqueId}`}
              className={cn('absolute inset-0', className)}
              transition={transition}
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
          )}
        </AnimatePresence>
        <div className="z-10">{child.props.children}</div>
      </>,
    );
  });
}