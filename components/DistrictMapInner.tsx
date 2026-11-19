'use client'

import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet'
// import { LatLngBounds } from 'leaflet'
import { useDistricts } from '@/hooks/useDistricts'
import { useTheme } from '@/hooks/useTheme'

// Mirrors the --brand/--brand-fg/--fg/--muted tokens in app/globals.css.
const PALETTE = {
  light: { brand: '#C2410C', brandStroke: '#9A3412', fill: '#18181B', stroke: '#52525B' },
  dark: { brand: '#EA580C', brandStroke: '#FDBA74', fill: '#FAFAFA', stroke: '#A1A1AA' },
}

interface DistrictMapInnerProps {
  selectedDistricts: number[]
  onDistrictSelect: (districtCode: number) => void
}

export default function DistrictMapInner({
  selectedDistricts,
  onDistrictSelect
}: DistrictMapInnerProps) {
  const { districts, loading, error } = useDistricts()
  const colors = PALETTE[useTheme().resolvedTheme]

  const getDistrictStyle = (districtCode: number) => {
    const isSelected = selectedDistricts.includes(districtCode)
    return {
      fillColor: isSelected ? colors.brand : colors.fill,
      weight: isSelected ? 2.5 : 1.5,
      opacity: 1,
      color: isSelected ? colors.brandStroke : colors.stroke,
      dashArray: '',
      fillOpacity: isSelected ? 0.55 : 0.06
    }
  }

  const handleDistrictClick = (districtCode: number) => {
    onDistrictSelect(districtCode)
  }

  if (loading) {
    return (
      <div className="bg-subtle flex items-center justify-center h-full">
        <div className="text-muted-foreground">A carregar mapa...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-subtle flex items-center justify-center h-full">
        <div className="text-destructive">Erro ao carregar distritos: {error}</div>
      </div>
    )
  }

  // Portugal bounds - commented out as not currently used
  // const portugalBounds = new LatLngBounds(
  //   [36.838, -12.733], // Southwest
  //   [42.280, -6.189]  // Northeast
  // )

  return (
    <MapContainer
      center={[39.7000, -7.8667]}
      zoom={7}
      style={{ height: '100%', width: '100%' }}
      minZoom={6}
      maxZoom={10}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {districts.map((district) => (
        <GeoJSON
          key={`district-${district.code}`}
          data={district.geo_shape}
          style={() => getDistrictStyle(district.code)}
          eventHandlers={{
            click: () => handleDistrictClick(district.code),
            mouseover: (e) => {
              const leafletLayer = e.target
              leafletLayer.setStyle({
                weight: 2.5,
                fillOpacity: 0.35,
                fillColor: colors.brand
              })
            },
            mouseout: (e) => {
              const leafletLayer = e.target
              leafletLayer.setStyle(getDistrictStyle(district.code))
            }
          }}
        />
      ))}
    </MapContainer>
  )
}