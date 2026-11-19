'use client'

import Link from "next/link"
import { Building2, ExternalLink, Heart, MapPin, TrendingUp } from "lucide-react"
import { EventSummary, EventCategoryToDisplayName, DistanceCategories } from "@/lib/types"
import { cn, getEventUrl } from "@/lib/utils"
import {
  eventPlace, formatDayRange, formatEuro, formatShortDate, fromPrice, isMultiDay,
  registrationLink, registrationStatus, subeventChip, typeLabels,
} from "@/lib/event-utils"
import { useSavedEvents } from "@/hooks/useSavedEvents"
import { DistanceChip, TypeChip } from "@/components/Chips"

interface EventRowProps {
  event: EventSummary
  today: string | null
  distanceKm?: number | null
  showDate?: boolean
}

export function EventRow({ event, today, distanceKm, showDate }: EventRowProps) {
  const { isSaved, toggleSave } = useSavedEvents()
  const saved = isSaved(event.id)
  const price = fromPrice(event, today)
  const status = registrationStatus(event, today)
  const link = registrationLink(event)
  const distanceChips = event.subevents.length > 0
    ? [...new Set(event.subevents.map(subeventChip))]
    : event.categories.filter(c => DistanceCategories.includes(c)).map(EventCategoryToDisplayName)
  const types = typeLabels(event)

  return (
    <article className="relative flex flex-wrap gap-x-6 gap-y-4 items-center px-5 sm:px-6 py-5 bg-surface border border-border rounded-[14px] hover:border-border-strong transition-colors">
      <div className="flex-[999_1_360px] min-w-0 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={getEventUrl(event)}
            className="font-display text-[19px] font-semibold leading-tight text-foreground no-underline after:absolute after:inset-0 after:rounded-[14px] hover:underline"
          >
            {event.name}
          </Link>
          {(showDate || isMultiDay(event)) && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-subtle text-fg-2">
              {formatDayRange(event.date, event.date_end)}
            </span>
          )}
        </div>
        {event.description_short && (
          <p className="m-0 text-sm text-muted-foreground truncate">{event.description_short}</p>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-2">
          <span className="flex items-center gap-1.5 min-w-0">
            <MapPin className="size-[15px] shrink-0" aria-hidden="true" />
            <span className="truncate">{eventPlace(event)}</span>
            {distanceKm != null && <span className="text-muted-foreground whitespace-nowrap">· {Math.round(distanceKm)} km</span>}
          </span>
          {event.organizer && (
            <span className="flex items-center gap-1.5 min-w-0">
              <Building2 className="size-[15px] shrink-0" aria-hidden="true" />
              <span className="truncate">{event.organizer}</span>
            </span>
          )}
        </div>
        {(distanceChips.length > 0 || types.length > 0) && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {distanceChips.map(chip => <DistanceChip key={chip} className="max-w-[260px]">{chip}</DistanceChip>)}
            {types.map(type => <TypeChip key={type}>{type}</TypeChip>)}
          </div>
        )}
      </div>

      <div className="flex-[1_0_200px] flex flex-col items-start sm:items-end gap-3">
        {price && (
          <div className="flex flex-col items-start sm:items-end">
            <span className="text-xs text-muted-foreground">a partir de</span>
            <span className="font-display text-[26px] font-bold leading-tight">{formatEuro(price.amount)}</span>
            {price.risesOn && (
              <span className="flex items-center gap-1 mt-1 text-xs font-semibold text-brand-fg bg-brand-soft px-2 py-0.5 rounded-md">
                <TrendingUp className="size-3" aria-hidden="true" />
                Sobe a {formatShortDate(price.risesOn)}
              </span>
            )}
          </div>
        )}
        <div className="relative z-10 flex gap-2">
          <button
            type="button"
            onClick={() => toggleSave(event.id)}
            aria-label={saved ? `Remover ${event.name} dos guardados` : `Guardar ${event.name}`}
            aria-pressed={saved}
            className="size-11 rounded-[10px] border border-border bg-surface text-foreground flex items-center justify-center hover:bg-subtle"
          >
            <Heart className={cn("size-[18px]", saved && "fill-brand text-brand")} aria-hidden="true" />
          </button>
          {status === "open" && link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 whitespace-nowrap min-h-11 px-[18px] rounded-[10px] bg-inverse text-inverse-foreground text-sm font-semibold no-underline hover:opacity-90"
            >
              Inscrever-se
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
          {status === "closed" && (
            <span className="flex items-center whitespace-nowrap min-h-11 px-4 rounded-[10px] bg-subtle text-muted-foreground text-sm font-medium">
              Inscrições fechadas
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
