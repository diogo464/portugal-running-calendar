import { useEffect } from "react"
import { ListFilters } from "@/lib/types"
import { useGeolocation } from "@/hooks/useGeolocation"

// Connects browser geolocation to the proximity part of a ListFilters state.
export function useFilterLocation(filters: ListFilters, onChange: (filters: ListFilters) => void) {
  const geo = useGeolocation()

  useEffect(() => {
    if (geo.position) onChange({ ...filters, proximityCenter: geo.position, proximityKm: filters.proximityKm ?? 50 })
    // Only react to a new position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.position])

  return {
    request: geo.requestLocation,
    clear: () => {
      geo.clearLocation()
      onChange({ ...filters, proximityCenter: null, proximityKm: null })
    },
    reset: geo.clearLocation,
    loading: geo.loading,
    error: geo.error,
  }
}
