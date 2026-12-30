'use client';

/**
 * Animated Background (21st.dev / ibelick)
 * https://21st.dev/@ibelick/components/animated-background
 * Lisens: MIT — components/admin/animated/licenses/LICENSE-hover-highlight
 */
import {
  Children,
  cloneElement,
  useId,
  useState,
  type ReactElement,
} from 'react';
import { AnimatePresence, motion, useReducedMotion, type Transition } from 'motion/react';
import { cn } from '@/lib/utils';
import { ADMIN_MOTION_TRANSITION } from '@/components/motion/21st/admin/motion-constants';

export type AnimatedBackgroundProps = {
  children:
    | ReactElement<{ 'data-id': string }>[]
    | ReactElement<{ 'data-id': string }>;
  defaultValue?: string;
  onValueChange?: (newActiveId: string | null) => void;
  className?: string;
  transition?: Transition;
  enableHover?: boolean;
};

export function AnimatedBackground({
  children,
  defaultValue,
  onValueChange,
  className,
  transition,
  enableHover = false,
}: AnimatedBackgroundProps) {
  const [uncontrolledId, setUncontrolledId] = useState<string | null>(defaultValue ?? null);
  const uniqueId = useId();
  const reducedMotion = useReducedMotion();
  const isControlled = defaultValue !== undefined;
  const activeId = isControlled ? (defaultValue ?? null) : uncontrolledId;

  const handleSetActiveId = (id: string | null) => {
    if (!isControlled) {
      setUncontrolledId(id);
    }
    onValueChange?.(id);
  };

  const motionTransition = reducedMotion
    ? { duration: 0 }
    : (transition ?? ADMIN_MOTION_TRANSITION);

  return Children.map(children, (child: ReactElement, index) => {
    const id = (child.props as { 'data-id': string })['data-id'];
    const childClassName = (child.props as { className?: string }).className;
    const childContent = (child.props as { children?: React.ReactNode }).children;

    const interactionProps = enableHover
      ? {
          onMouseEnter: () => handleSetActiveId(id),
          onMouseLeave: () => handleSetActiveId(null),
        }
      : {
          onClick: () => handleSetActiveId(id),
        };

    return cloneElement(
      child as ReactElement<Record<string, unknown>>,
      {
        key: id ?? index,
        className: cn('relative inline-flex', childClassName),
        'data-checked': activeId === id ? 'true' : 'false',
        ...interactionProps,
      },
      <>
        <AnimatePresence initial={false}>
          {activeId === id ? (
            <motion.div
              layoutId={`background-${uniqueId}`}
              className={cn('absolute inset-0', className)}
              transition={motionTransition}
              initial={{ opacity: defaultValue ? 1 : 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
          ) : null}
        </AnimatePresence>
        <div className="relative z-10 inline-flex min-w-0 items-center justify-center gap-2">
          {childContent}
        </div>
      </>,
    );
  });
}