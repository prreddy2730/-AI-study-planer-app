import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * The one text input in the app. Radius and timing come from the `--app-*`
 * tokens; the focus ring comes from the global `:focus-visible` rule so inputs
 * inside CSS Modules match these exactly.
 *
 * `text-base` on small screens is deliberate — iOS Safari zooms the viewport
 * when a focused field is under 16px.
 */
const inputVariants = [
  "flex h-10 w-full rounded-[var(--app-radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] backdrop-blur-md px-3 py-2",
  "text-base md:text-sm text-foreground placeholder:text-muted-foreground shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]",
  "transition-[color,background-color,border-color,box-shadow]",
  "duration-[var(--app-duration-fast)] ease-[var(--app-ease-out)]",
  "focus:bg-[var(--glass-bg-elevated)] focus:border-primary/50",
  "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-destructive",
].join(" ")

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(inputVariants, className)}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input, inputVariants }
