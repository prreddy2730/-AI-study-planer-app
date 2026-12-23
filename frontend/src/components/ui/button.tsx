import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * The one button in the app.
 *
 * Radius, timing and easing come from the `--app-*` tokens in globals.css, so a
 * button on the exams page feels identical to one in a modal. The focus ring is
 * inherited from the global `:focus-visible` rule rather than restated here —
 * that way native `<button>`s inside CSS Modules get the same ring for free.
 *
 * `press` (globals.css) supplies the tactile scale on :active and is disabled
 * automatically under `prefers-reduced-motion`.
 */
const buttonVariants = cva(
  [
    "press inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "rounded-[var(--app-radius-md)] text-sm font-medium",
    "transition-[color,background-color,border-color,box-shadow,transform]",
    "duration-[var(--app-duration-base)] ease-[var(--app-ease-out)]",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-br from-[#0284c7] to-[#0891b2] hover:from-[#0369a1] hover:to-[#0e7490] dark:from-[#06b6d4] dark:to-[#0ea5e9] dark:hover:from-[#22d3ee] dark:hover:to-[#38bdf8] text-white font-medium shadow-[0_8px_22px_-6px_rgba(2, 132, 199,0.48),inset_0_1px_0_rgba(255,255,255,0.28)] hover:shadow-[0_12px_28px_-6px_rgba(8, 145, 178,0.55)] active:scale-[0.98]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm active:scale-[0.98]",
        outline:
          "border border-[var(--glass-border)] [border-top-color:var(--glass-highlight)] bg-[var(--glass-bg)] backdrop-blur-xl text-foreground hover:bg-[var(--glass-bg-elevated)] hover:text-foreground shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] active:scale-[0.98]",
        secondary:
          "border border-[var(--glass-border)] bg-secondary/75 backdrop-blur-md text-secondary-foreground hover:bg-secondary/95 active:scale-[0.98]",
        ghost: "bg-transparent text-foreground hover:bg-[var(--glass-bg-subtle)] hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3",
        lg: "h-11 px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  /** Swaps the leading icon for a spinner and blocks input while true. */
  loading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    // `asChild` renders into someone else's element (a Link, usually), which can
    // only take a single child — so the icon/spinner decoration is skipped.
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      )
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          leftIcon
        )}
        {children}
        {!loading && rightIcon}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
