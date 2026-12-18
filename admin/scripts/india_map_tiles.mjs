/**
 * Shared helpers for the NOMAD India map scripts (build_india_geodata.mjs and
 * verify_india_map.mjs): the boxes the map style uses, and reading boundary
 * lines out of the Protomaps daily build.
 *
 * The two boxes MUST match app/utils/india_map_view.ts (a unit test checks it).
 */
import { createRequire } from 'node:module'
import zlib from 'node:zlib'

const require = createRequire(import.meta.url)
const { PMTiles } = require('pmtiles')
const vectorTile = require('@mapbox/vector-tile')
const VectorTile = vectorTile.VectorTile || vectorTile.default?.VectorTile
const pbf = require('pbf')
const Pbf = pbf.default || pbf

/** Below zoom 6: contested lines are hidden inside this box (lon/lat: W, S, E, N). */
export const LOW_ZOOM_BOX = [72, 32.25, 81, 37.4]

/**
 * From zoom 6: the two zoom-6 tiles that hold every contested line in Jammu &
 * Kashmir and Ladakh (columns 73.125-84.375 E, row 31.952-36.598 N).
 */
export const HIDE_TILE_RECT = [73.125, 31.952, 84.375, 36.598]

/**
 * HIDE_TILE_RECT grown by 0.12 degrees, because tile features overhang their
 * tile by a small buffer. A disputed tile feature lying wholly inside this box
 * is hidden from zoom 6.
 */
export const HIDE_BOX = [73.005, 31.832, 84.495, 36.718]

export const inBox = ([lon, lat], box) =>
  lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3]

// Flat-earth distances are fine here: the area is a few hundred km across.
const KM_PER_DEGREE = 111.32
const COS_REFERENCE_LAT = Math.cos((34.5 * Math.PI) / 180)
export const toKm = ([lon, lat]) => [lon * KM_PER_DEGREE * COS_REFERENCE_LAT, lat * KM_PER_DEGREE]

export function distancePointToSegmentKm([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax
  const dy = by - ay
  const lengthSquared = dx * dx + dy * dy
  let t = lengthSquared ? ((px - ax) * dx + (py - ay) * dy) / lengthSquared : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

export function segmentLengthKm(a, b) {
  const [ax, ay] = toKm(a)
  const [bx, by] = toKm(b)
  return Math.hypot(ax - bx, ay - by)
}

/** Points along a lon/lat line, about `everyKm` apart, always including the ends. */
export function sampleLine(coordinates, everyKm) {
  const points = []
  for (let i = 1; i < coordinates.length; i++) {
    const a = coordinates[i - 1]
    const b = coordinates[i]
    const steps = Math.max(1, Math.ceil(segmentLengthKm(a, b) / everyKm))
    for (let s = 0; s < steps; s++) {
      points.push([a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps])
    }
  }
  if (coordinates.length > 0) points.push(coordinates[coordinates.length - 1])
  return points
}

/** The newest Protomaps daily build: { key, url }. */
export async function latestProtomapsBuild() {
  const response = await fetch('https://build-metadata.protomaps.dev/builds.json')
  if (!response.ok) throw new Error(`Could not list Protomaps builds (HTTP ${response.status})`)
  const builds = await response.json()
  const latest = builds.sort((a, b) => (a.key < b.key ? 1 : -1))[0]
  return { key: latest.key, url: `https://build.protomaps.com/${latest.key}` }
}

export function openTiles(url) {
  const archive = new PMTiles(url)
  return {
    archive,
    tileAt(lon, lat, zoom) {
      const x = Math.floor(((lon + 180) / 360) * 2 ** zoom)
      const rad = (lat * Math.PI) / 180
      const y = Math.floor(
        ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom
      )
      return [x, y]
    },
  }
}

/**
 * Line features of the `boundaries` layer of one tile, as lon/lat.
 * Each entry is one tile feature: { parts, disputed, unrecognized, countryLevel, kind }.
 */
export async function readBoundaryLines(tiles, zoom, x, y) {
  const max = 2 ** zoom
  if (x < 0 || y < 0 || x >= max || y >= max) return []
  const tile = await tiles.archive.getZxy(zoom, x, y)
  if (!tile) return []
  let buffer = Buffer.from(tile.data)
  try {
    buffer = zlib.gunzipSync(buffer)
  } catch {
    // Already decompressed.
  }
  const layer = new VectorTile(new Pbf(buffer)).layers.boundaries
  if (!layer) return []

  const worldSize = layer.extent * max
  const lines = []
  for (let i = 0; i < layer.length; i++) {
    const feature = layer.feature(i)
    if (feature.type !== 2) continue
    const p = feature.properties
    const parts = feature.loadGeometry().map((ring) =>
      ring.map((point) => {
        const worldX = point.x + x * layer.extent
        const worldY = point.y + y * layer.extent
        const lon = (worldX / worldSize) * 360 - 180
        const lat =
          (360 / Math.PI) *
            Math.atan(Math.exp(((180 - (worldY / worldSize) * 360) * Math.PI) / 180)) -
          90
        return [lon, lat]
      })
    )
    lines.push({
      parts,
      disputed: p.disputed === true,
      unrecognized: p.kind === 'unrecognized_country',
      countryLevel: typeof p.kind_detail === 'number' && p.kind_detail <= 2,
      kind: p.kind,
    })
  }
  return lines
}
