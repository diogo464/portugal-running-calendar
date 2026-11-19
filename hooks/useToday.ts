import { useSyncExternalStore } from "react"
import { formatDateKey } from "@/lib/utils"

const subscribe = () => () => {}
const getSnapshot = () => formatDateKey(new Date())
const getServerSnapshot = () => null

// Today's YYYY-MM-DD in the viewer's timezone. Null while prerendering and hydrating,
// so date-dependent UI never bakes the build date into the static HTML.
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
