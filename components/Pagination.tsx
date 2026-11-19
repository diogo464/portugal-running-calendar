'use client'

import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export const PAGE_SIZE = 12

export function pageCount(totalItems: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(totalItems / pageSize))
}

function pageWindow(page: number, total: number, size: number): number[] {
  const count = Math.min(total, size)
  const start = Math.min(Math.max(1, page - Math.floor(size / 2)), total - count + 1)
  return Array.from({ length: count }, (_, i) => start + i)
}

interface PaginationProps {
  page: number
  totalPages: number
  onChange: (page: number) => void
}

export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages <= 1) return null

  const navButton = "min-h-11 px-3.5 rounded-[10px] border border-border-strong bg-surface text-sm font-medium flex items-center gap-1.5 hover:bg-subtle disabled:opacity-40 disabled:pointer-events-none"
  const numberButton = (n: number, extra?: string) => (
    <button
      key={`${extra}-${n}`}
      type="button"
      onClick={() => onChange(n)}
      aria-label={`Página ${n}`}
      aria-current={n === page ? "page" : undefined}
      className={cn(
        "size-11 rounded-[10px] text-sm font-semibold tabular-nums",
        n === page ? "bg-inverse text-inverse-foreground" : "border border-border-strong bg-surface hover:bg-subtle",
        extra
      )}
    >
      {n}
    </button>
  )

  return (
    <div className="@container w-full">
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3">
      <button type="button" className={navButton} disabled={page === 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        <span className="hidden @lg:inline">Anterior</span>
      </button>
      <div className="flex items-center gap-1.5">
        {/* Sized by the list's own width, which is narrow beside the map */}
        {pageWindow(page, totalPages, 3).map(n => numberButton(n, "@md:hidden"))}
        {pageWindow(page, totalPages, 5).map(n => numberButton(n, "hidden @md:block @2xl:hidden"))}
        {pageWindow(page, totalPages, 7).map(n => numberButton(n, "hidden @2xl:block"))}
      </div>
      <button type="button" className={navButton} disabled={page === totalPages} onClick={() => onChange(page + 1)}>
        <span className="hidden @lg:inline">Próxima</span>
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </nav>
    </div>
  )
}
