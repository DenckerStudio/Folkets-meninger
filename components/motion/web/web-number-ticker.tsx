"use client"

/**
 * Adapted from 21st.dev Number Ticker (magicui).
 * @see https://21st.dev/@dillionverma/components/number-ticker
 * @license MIT — licenses/number-ticker-LICENSE
 */

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react"
import { useInView, useMotionValue, useSpring } from "motion/react"

import { cn } from "@/lib/utils"
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion"

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
  /** The value to count to. */
  value: number
  /** The value to start counting from when animating in view. */
  startValue?: number
  /** The direction to count in. */
  direction?: "up" | "down"
  /** The delay before counting. */
  delay?: number
  /** The number of decimal places to show. */
  decimalPlaces?: number
}

function formatNumber(value: number, decimalPlaces: number) {
  return Intl.NumberFormat("nb-NO", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(value.toFixed(decimalPlaces)))
}

export function NumberTicker({
  value,
  startValue = 0,
  direction = "up",
  delay = 0,
  className,
  decimalPlaces = 0,
  ...props
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const finalLabel = formatNumber(value, decimalPlaces)
  const motionValue = useMotionValue(value)
  const springValue = useSpring(motionValue, {
    damping: 80,
    stiffness: 120,
  })
  const isInView = useInView(ref, { once: true, margin: "0px" })

  useEffect(() => {
    if (reducedMotion || !isInView) {
      return
    }

    let timer: ReturnType<typeof setTimeout> | null = null

    const from = direction === "down" ? value : startValue
    const to = direction === "down" ? startValue : value
    motionValue.set(from)

    timer = setTimeout(() => {
      motionValue.set(to)
    }, delay * 1000)

    return () => {
      if (timer !== null) {
        clearTimeout(timer)
      }
    }
  }, [motionValue, isInView, delay, value, direction, startValue, reducedMotion])

  useEffect(() => {
    if (reducedMotion || !isInView) {
      return
    }

    return springValue.on("change", (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNumber(latest, decimalPlaces)
      }
    })
  }, [springValue, decimalPlaces, reducedMotion, isInView])

  return (
    <span
      ref={ref}
      className={cn(
        "inline-block tabular-nums tracking-tight text-foreground",
        className
      )}
      {...props}
    >
      {finalLabel}
    </span>
  )
}

export { NumberTicker as WebNumberTicker };