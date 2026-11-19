'use client'

import { Heart, Map, CalendarDays, List, Route } from "lucide-react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { ThemeToggle } from "@/components/ThemeToggle"
import { useSavedEvents } from "@/hooks/useSavedEvents"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/", label: "Lista", icon: List },
  { href: "/calendar", label: "Calendário", icon: CalendarDays },
  { href: "/map", label: "Mapa", icon: Map },
]

export function Header() {
  const pathname = usePathname()
  const { savedEventIds } = useSavedEvents()
  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname.startsWith(href)

  return (
    <header className="bg-surface border-b border-border">
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link href="/" className="flex items-center gap-3 text-foreground no-underline">
          <span className="size-10 rounded-[10px] bg-inverse text-inverse-foreground flex items-center justify-center">
            <Route className="size-[22px]" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="font-display font-bold text-xl leading-tight"><span className="hidden sm:inline">Portugal </span>Run Calendar</span>
            <span className="hidden sm:block text-[13px] text-muted-foreground">Todas as provas de corrida em Portugal</span>
          </span>
        </Link>

        <nav aria-label="Vistas" className="order-3 md:order-2 w-full md:w-auto flex gap-1 p-1 bg-subtle rounded-xl">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex-1 md:flex-none flex items-center justify-center gap-2 min-h-10 px-4 rounded-[9px] text-sm no-underline",
                  active
                    ? "bg-surface text-foreground font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                    : "text-muted-foreground font-medium hover:text-foreground"
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            )
          })}
        </nav>

        <div className="order-2 md:order-3 flex gap-2 items-center">
          <ThemeToggle />
          <Link
            href="/saved"
            aria-current={pathname === "/saved" ? "page" : undefined}
            className="flex items-center gap-2 min-h-11 px-3.5 rounded-[10px] border border-border bg-surface text-foreground font-semibold text-sm no-underline hover:bg-subtle"
          >
            <Heart className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Guardados</span>
            <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-brand text-white text-xs flex items-center justify-center" aria-label={`${savedEventIds.size} guardados`}>
              {savedEventIds.size}
            </span>
          </Link>
        </div>
      </div>
    </header>
  )
}
