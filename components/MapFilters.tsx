import { X } from "lucide-react"
import { DateRange, DateRangeLabel, DistanceCategories, DistanceFilterLabel, EventCategory, EventCategoryToDisplayName, MapFilters as MapFiltersState, TypeCategories } from "@/lib/types"
import { ToggleChip } from "@/components/Chips"

interface MapFiltersProps {
  filters: MapFiltersState
  onFiltersChange: (filters: MapFiltersState) => void
  districtNames: Record<number, string>
}

export function MapFilters({ filters, onFiltersChange, districtNames }: MapFiltersProps) {
  const toggleCategory = (category: EventCategory) => onFiltersChange({
    ...filters,
    eventCategories: filters.eventCategories.includes(category)
      ? filters.eventCategories.filter(c => c !== category)
      : [...filters.eventCategories, category],
  })

  const removeDistrict = (code: number) =>
    onFiltersChange({ ...filters, selectedDistricts: filters.selectedDistricts.filter(d => d !== code) })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="m-0 font-display text-xl font-semibold">Filtros</h2>
        <button
          type="button"
          onClick={() => onFiltersChange({ eventCategories: [], dateRange: "anytime", selectedDistricts: [] })}
          className="min-h-11 text-sm font-medium text-brand-fg hover:underline"
        >
          Limpar
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Distritos</span>
        {filters.selectedDistricts.length === 0 ? (
          <p className="m-0 text-sm text-muted-foreground">Clique no mapa para escolher um ou mais distritos.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {filters.selectedDistricts.map(code => (
              <button
                key={code}
                type="button"
                onClick={() => removeDistrict(code)}
                aria-label={`Remover ${districtNames[code] ?? `distrito ${code}`}`}
                className="min-h-9 px-3 rounded-lg bg-inverse text-inverse-foreground text-[13px] font-semibold flex items-center gap-1.5"
              >
                {districtNames[code] ?? `Distrito ${code}`}
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>

      <label className="flex flex-col gap-2 text-sm font-semibold">
        Período
        <select
          value={filters.dateRange}
          onChange={e => onFiltersChange({ ...filters, dateRange: e.target.value as DateRange })}
          className="min-h-11 px-3 rounded-[10px] border border-border-strong bg-surface text-foreground font-normal"
        >
          {(Object.keys(DateRangeLabel) as DateRange[]).map(range => <option key={range} value={range}>{DateRangeLabel[range]}</option>)}
        </select>
      </label>

      <fieldset className="border-0 p-0 m-0 flex flex-col gap-2.5">
        <legend className="text-sm font-semibold p-0 mb-2.5">Distância</legend>
        <div className="flex flex-wrap gap-2">
          {DistanceCategories.map(category => (
            <ToggleChip key={category} pressed={filters.eventCategories.includes(category)} onClick={() => toggleCategory(category)}>
              {DistanceFilterLabel[category]}
            </ToggleChip>
          ))}
        </div>
      </fieldset>

      <fieldset className="border-0 p-0 m-0 flex flex-col gap-2.5">
        <legend className="text-sm font-semibold p-0 mb-2.5">Tipo de prova</legend>
        <div className="flex flex-wrap gap-2">
          {TypeCategories.map(category => (
            <ToggleChip key={category} pressed={filters.eventCategories.includes(category)} onClick={() => toggleCategory(category)}>
              {EventCategoryToDisplayName(category)}
            </ToggleChip>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
