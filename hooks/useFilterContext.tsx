'use client'

import React, { createContext, useContext, useState, ReactNode } from 'react'
import { ListFilters, MapFilters } from '@/lib/types'

interface FilterStates {
  lista: ListFilters
  calendario: ListFilters
  mapa: MapFilters
}

interface FilterContextType {
  getFilters: <T extends keyof FilterStates>(page: T) => FilterStates[T]
  setFilters: <T extends keyof FilterStates>(page: T, filters: FilterStates[T]) => void
}

export const defaultListFilters: ListFilters = {
  search: "",
  datePreset: "anytime",
  distances: [],
  types: [],
  district: null,
  proximityKm: null,
  proximityCenter: null,
  openOnly: false,
}

const defaultFilterStates: FilterStates = {
  lista: defaultListFilters,
  calendario: defaultListFilters,
  mapa: { eventCategories: [], dateRange: 'anytime', selectedDistricts: [] },
}

const FilterContext = createContext<FilterContextType | undefined>(undefined)

export function FilterProvider({ children }: { children: ReactNode }) {
  const [filterStates, setFilterStates] = useState<FilterStates>(defaultFilterStates)

  const getFilters = <T extends keyof FilterStates>(page: T) => filterStates[page]

  const setFilters = <T extends keyof FilterStates>(page: T, filters: FilterStates[T]) => {
    setFilterStates(prev => ({ ...prev, [page]: filters }))
  }

  return (
    <FilterContext.Provider value={{ getFilters, setFilters }}>
      {children}
    </FilterContext.Provider>
  )
}

export function useFilterContext() {
  const context = useContext(FilterContext)
  if (context === undefined) {
    throw new Error('useFilterContext must be used within a FilterProvider')
  }
  return context
}
