import { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function DistanceChip({ children, className }: { children: ReactNode, className?: string }) {
  return (
    <span className={cn("max-w-full truncate text-[13px] font-semibold px-2.5 py-1 rounded-md bg-inverse text-inverse-foreground", className)}>
      {children}
    </span>
  )
}

export function TypeChip({ children }: { children: ReactNode }) {
  return (
    <span className="text-[13px] font-medium px-2.5 py-[3px] rounded-md border border-border-strong text-fg-2">
      {children}
    </span>
  )
}

interface ToggleProps {
  pressed: boolean
  onClick: () => void
  children: ReactNode
}

// Square-ish toggle used inside filter panels.
export function ToggleChip({ pressed, onClick, children }: ToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "min-h-9 px-3 rounded-lg border text-[13px] transition-colors",
        pressed
          ? "border-inverse bg-inverse text-inverse-foreground font-semibold"
          : "border-border-strong bg-surface text-foreground hover:bg-subtle"
      )}
    >
      {children}
    </button>
  )
}

export function SegmentedControl<T extends string>({ value, options, onChange, label }: {
  value: T
  options: { value: T, label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 p-1 bg-subtle rounded-xl">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "min-h-10 px-[18px] rounded-[9px] text-sm",
            value === option.value
              ? "bg-surface text-foreground font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
              : "text-fg-2 font-medium hover:text-foreground"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
