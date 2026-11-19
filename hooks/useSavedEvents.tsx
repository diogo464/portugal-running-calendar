"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { EventSummary } from "@/lib/types"

const SAVED_EVENTS_KEY = "portugal-running-saved-events"

interface SavedEventsState {
  savedEventIds: Set<number>
  isSaved: (eventId: number) => boolean
  toggleSave: (eventId: number) => void
  clearAll: () => void
  getSavedEvents: (allEvents: EventSummary[]) => EventSummary[]
}

const SavedEventsContext = createContext<SavedEventsState | undefined>(undefined)

function persist(ids: Set<number>) {
  try {
    localStorage.setItem(SAVED_EVENTS_KEY, JSON.stringify([...ids]))
  } catch (error) {
    console.error("Error saving events:", error)
  }
}

export function SavedEventsProvider({ children }: { children: React.ReactNode }) {
  const [savedEventIds, setSavedEventIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_EVENTS_KEY)
      if (saved) setSavedEventIds(new Set(JSON.parse(saved) as number[]))
    } catch (error) {
      console.error("Error loading saved events:", error)
    }
  }, [])

  const toggleSave = useCallback((eventId: number) => {
    setSavedEventIds(prev => {
      const next = new Set(prev)
      if (next.has(eventId)) next.delete(eventId)
      else next.add(eventId)
      persist(next)
      return next
    })
  }, [])

  const clearAll = useCallback(() => {
    const next = new Set<number>()
    persist(next)
    setSavedEventIds(next)
  }, [])

  const value = useMemo<SavedEventsState>(() => ({
    savedEventIds,
    isSaved: (eventId) => savedEventIds.has(eventId),
    toggleSave,
    clearAll,
    getSavedEvents: (allEvents) => allEvents.filter(event => savedEventIds.has(event.id)),
  }), [savedEventIds, toggleSave, clearAll])

  return <SavedEventsContext.Provider value={value}>{children}</SavedEventsContext.Provider>
}

export function useSavedEvents() {
  const context = useContext(SavedEventsContext)
  if (context === undefined)
    throw new Error("useSavedEvents must be used within a SavedEventsProvider")
  return context
}
