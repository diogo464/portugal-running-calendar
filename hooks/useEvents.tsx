import { EventSummary, EventSummariesSchema } from "@/lib/types"
import { useDataFetcher, createDataCache } from "./useDataFetcher"

const eventsCache = createDataCache<EventSummary[]>()
const buildTimestamp = process.env.NEXT_PUBLIC_BUILD_TIMESTAMP
const eventsUrl = buildTimestamp
  ? `/events.json?v=${encodeURIComponent(buildTimestamp)}`
  : '/events.json'
const parseEvents = (data: unknown) => EventSummariesSchema.parse(data)

export function useEvents() {
  const { data, loading, error } = useDataFetcher(eventsUrl, parseEvents, eventsCache)

  return {
    events: data || [],
    loading,
    error
  }
}
