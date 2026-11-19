'use client'

import { useEffect, useRef } from "react"
import maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { Coordinates } from "@/lib/types"
import { useTheme } from "@/hooks/useTheme"

const STYLES = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
}

interface EventLocationMapProps {
  coordinates: Coordinates
  label: string
}

export default function EventLocationMap({ coordinates, label }: EventLocationMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const appliedTheme = useRef<string | null>(null)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    if (!container.current) return
    const center: [number, number] = [coordinates.lon, coordinates.lat]
    const instance = new maplibregl.Map({
      container: container.current,
      style: STYLES[resolvedTheme],
      center,
      zoom: 13,
      scrollZoom: false,
      attributionControl: { compact: true },
    })
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right")
    instance.touchZoomRotate.disableRotation()
    instance.dragRotate.disable()

    const pin = document.createElement("div")
    pin.className = "size-11 rounded-full bg-inverse text-inverse-foreground flex items-center justify-center shadow-[0_0_0_8px_rgba(24,24,27,0.12)]"
    pin.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path><circle cx="12" cy="10" r="3"></circle></svg>'
    pin.setAttribute("role", "img")
    pin.setAttribute("aria-label", label)
    new maplibregl.Marker({ element: pin }).setLngLat(center).addTo(instance)

    map.current = instance
    appliedTheme.current = resolvedTheme
    return () => {
      instance.remove()
      map.current = null
    }
    // Theme changes are handled by setStyle below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coordinates.lat, coordinates.lon, label])

  useEffect(() => {
    if (!map.current || appliedTheme.current === resolvedTheme) return
    appliedTheme.current = resolvedTheme
    map.current.setStyle(STYLES[resolvedTheme])
  }, [resolvedTheme])

  return <div ref={container} className="h-[280px] w-full" aria-label={`Mapa: ${label}`} />
}
