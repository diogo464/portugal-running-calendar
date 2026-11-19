'use client'

import { useState } from "react"
import { ChevronDown, LocateFixed, MapPin, Search } from "lucide-react"
import { DateRange, DateRangeLabel, DistanceCategories, DistanceFilterLabel, EventCategory, EventCategoryToDisplayName, ListFilters, TypeCategories } from "@/lib/types"
import { ToggleChip } from "@/components/Chips"
import { cn } from "@/lib/utils"

export interface DistrictOption {
  code: number
  name: string
}

interface ListFiltersPanelProps {
  filters: ListFilters
  onChange: (filters: ListFilters) => void
  onClear: () => void
  districts: DistrictOption[]
  activeCount: number
  showPeriod?: boolean
  location: {
    request: () => void
    clear: () => void
    loading: boolean
    error: string | null
  }
}

const ANY_DISTANCE = 200

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter(v => v !== value) : [...list, value]
}

export function ListFiltersPanel({ filters, onChange, onClear, districts, activeCount, location, showPeriod = true }: ListFiltersPanelProps) {
  const [open, setOpen] = useState(false)
  const set = (patch: Partial<ListFilters>) => onChange({ ...filters, ...patch })

  const proximityValue = filters.proximityKm ?? ANY_DISTANCE

  return (
    <aside aria-label="Filtros" className="flex-[1_1_260px] max-w-full lg:max-w-[300px] bg-surface border border-border rounded-2xl p-5 sm:p-6 flex flex-col gap-6 self-start">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          className="lg:pointer-events-none flex items-center gap-2 font-display text-xl font-semibold"
        >
          Filtros
          {activeCount > 0 && <span className="text-xs font-sans font-semibold px-2 py-0.5 rounded-full bg-inverse text-inverse-foreground">{activeCount}</span>}
          <ChevronDown className={cn("size-4 lg:hidden transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
        <button type="button" onClick={onClear} className="min-h-11 text-sm font-medium text-brand-fg hover:underline">
          Limpar
        </button>
      </div>

      <div className={cn("flex-col gap-6", open ? "flex" : "hidden lg:flex")}>
        <label className="flex flex-col gap-2 text-sm font-semibold">
          Pesquisar
          <span className="flex items-center gap-2 min-h-11 px-3 rounded-[10px] border border-border-strong text-muted-foreground focus-within:border-foreground">
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={filters.search}
              onChange={e => set({ search: e.target.value })}
              placeholder="Nome, cidade ou organizador"
              className="border-0 outline-none flex-1 min-w-0 text-sm font-normal text-foreground bg-transparent"
            />
          </span>
        </label>

        {showPeriod && <label className="flex flex-col gap-2 text-sm font-semibold">
          Período
          <select
            value={filters.datePreset}
            onChange={e => set({ datePreset: e.target.value as DateRange })}
            className="min-h-11 px-3 rounded-[10px] border border-border-strong bg-surface text-foreground font-normal"
          >
            {(Object.keys(DateRangeLabel) as DateRange[]).map(range => (
              <option key={range} value={range}>{DateRangeLabel[range]}</option>
            ))}
          </select>
        </label>}

        <fieldset className="border-0 p-0 m-0 flex flex-col gap-2.5">
          <legend className="text-sm font-semibold p-0 mb-2.5">Distância</legend>
          <div className="flex flex-wrap gap-2">
            {DistanceCategories.map(category => (
              <ToggleChip
                key={category}
                pressed={filters.distances.includes(category)}
                onClick={() => set({ distances: toggle(filters.distances, category) })}
              >
                {DistanceFilterLabel[category]}
              </ToggleChip>
            ))}
          </div>
        </fieldset>

        <fieldset className="border-0 p-0 m-0 flex flex-col gap-1">
          <legend className="text-sm font-semibold p-0 mb-1.5">Tipo de prova</legend>
          {TypeCategories.map((category: EventCategory) => (
            <label key={category} className="flex items-center gap-2.5 min-h-9 text-sm">
              <input
                type="checkbox"
                checked={filters.types.includes(category)}
                onChange={() => set({ types: toggle(filters.types, category) })}
                className="size-[18px] accent-[var(--inverse)]"
              />
              {EventCategoryToDisplayName(category)}
            </label>
          ))}
        </fieldset>

        <label className="flex flex-col gap-2 text-sm font-semibold">
          Distrito / região
          <select
            value={filters.district ?? ""}
            onChange={e => set({ district: e.target.value === "" ? null : Number(e.target.value) })}
            className="min-h-11 px-3 rounded-[10px] border border-border-strong bg-surface text-foreground font-normal"
          >
            <option value="">Todo o país</option>
            {districts.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}
          </select>
        </label>

        <div className="flex flex-col gap-2">
          <label htmlFor="proximity" className="text-sm font-semibold">Proximidade</label>
          <input
            id="proximity"
            type="range"
            min={5}
            max={ANY_DISTANCE}
            step={5}
            value={proximityValue}
            disabled={!filters.proximityCenter}
            onChange={e => {
              const km = Number(e.target.value)
              set({ proximityKm: km >= ANY_DISTANCE ? null : km })
            }}
            className="w-full accent-[var(--inverse)] disabled:opacity-40"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>5 km</span>
            <span>{filters.proximityCenter && filters.proximityKm !== null ? `Até ${filters.proximityKm} km` : "Qualquer distância"}</span>
          </div>
          {filters.proximityCenter ? (
            <button
              type="button"
              onClick={location.clear}
              className="min-h-11 rounded-[10px] border border-border-strong bg-subtle text-sm font-medium flex items-center justify-center gap-2"
            >
              <LocateFixed className="size-4" aria-hidden="true" />
              A usar a sua localização · remover
            </button>
          ) : (
            <button
              type="button"
              onClick={location.request}
              disabled={location.loading}
              className="min-h-11 rounded-[10px] border border-dashed border-faint bg-background text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <MapPin className="size-4" aria-hidden="true" />
              {location.loading ? "A obter localização…" : "Usar a minha localização"}
            </button>
          )}
          {location.error && <p className="m-0 text-xs text-destructive">{location.error}</p>}
        </div>

        <label className="flex items-center justify-between gap-3 min-h-11 pt-4 border-t border-subtle text-sm font-semibold">
          Só com inscrições abertas
          <input
            type="checkbox"
            checked={filters.openOnly}
            onChange={e => set({ openOnly: e.target.checked })}
            className="size-[18px] accent-[var(--inverse)]"
          />
        </label>
      </div>
    </aside>
  )
}
