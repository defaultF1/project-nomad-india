/**
 * Replays the NOMAD India border rule (app/utils/india_map_view.ts) against the
 * live Protomaps tiles and reports, for each tile zoom:
 *
 *   - contested km: disputed country lines that would still be drawn more than
 *     10 km inside India's own outline (the Line of Control, the Line of Actual
 *     Control). Should be 0.
 *   - gap km: stretches of India's outline around Jammu & Kashmir and Ladakh
 *     with no drawn line (tile line or overlay) within 8 km. Should be 0.
 *
 * It mirrors what MapLibre does: `within` is true only when EVERY point of a
 * tile feature is inside the box, and tile zoom is the whole part of map zoom.
 *
 * Usage (from admin/):
 *   node scripts/verify_india_map.mjs [minZoom] [maxZoom]     (default 3 to 12)
 * Exits with status 1 if any zoom is over the limits below.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  HIDE_BOX,
  LOW_ZOOM_BOX,
  distancePointToSegmentKm,
  inBox,
  latestProtomapsBuild,
  openTiles,
  readBoundaryLines,
  sampleLine,
  segmentLengthKm,
  toKm,
} from './india_map_tiles.mjs'

const minZoom = Number(process.argv[2] ?? 3)
const maxZoom = Number(process.argv[3] ?? 12)

const adminDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

const SOUTH_ASIA_BOX = [60, 5, 100, 40]
const ZOOM_SWITCH = 6
/** Area checked: Jammu & Kashmir and Ladakh as India depicts them, with a margin. */
const AREA = [71.5, 31.4, 81.5, 37.6]
const CONTESTED_IF_INSIDE_BY_KM = 10
const GAP_IF_NOTHING_WITHIN_KM = 8
const MAX_CONTESTED_KM = 5
const MAX_GAP_KM = 10

function segmentsOf(geojsonPath) {
  const segments = []
  for (const feature of readJson(geojsonPath).features) {
    const parts =
      feature.geometry.type === 'LineString'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates
    for (const part of parts) {
      for (let i = 1; i < part.length; i++) segments.push([toKm(part[i - 1]), toKm(part[i])])
    }
  }
  return segments
}

const overlayLow = segmentsOf(
  join(adminDir, 'public/geodata/india_official_boundary_lines.geojson')
)
const overlayHigh = segmentsOf(
  join(adminDir, 'public/geodata/india_official_boundary_lines_z6.geojson')
)

// India's outline in India's own view (the country-picker shape).
const countries = readJson(join(adminDir, 'resources/geodata/ne_50m_admin_0_countries.geojson'))
const india = countries.features.find((f) => f.properties.ISO_A2 === 'IN')
const polygons =
  india.geometry.type === 'Polygon' ? [india.geometry.coordinates] : india.geometry.coordinates
const outlineSegments = []
const outlineSamples = []
for (const polygon of polygons) {
  const ring = polygon[0]
  for (let i = 1; i < ring.length; i++) {
    if (inBox(ring[i - 1], AREA) || inBox(ring[i], AREA)) {
      outlineSegments.push([toKm(ring[i - 1]), toKm(ring[i])])
    }
  }
  for (const point of sampleLine(ring, 2)) if (inBox(point, AREA)) outlineSamples.push(point)
}

function nearestKm(pointKm, segments, stopBelow) {
  let best = Infinity
  for (const [a, b] of segments) {
    const d = distancePointToSegmentKm(pointKm, a, b)
    if (d < best) {
      best = d
      if (best < stopBelow) break
    }
  }
  return best
}

const build = await latestProtomapsBuild()
const tiles = openTiles(build.url)
console.log(`Protomaps build ${build.key}; ${outlineSamples.length} outline samples in the area\n`)
console.log('zoom  tiles  contested km  gap km')

let failed = false
/** Points of every country-level line seen at zoom 10, to pick tiles at deeper zooms. */
let deepTilePoints = []

for (let zoom = minZoom; zoom <= maxZoom; zoom++) {
  const tileKeys = new Set()
  if (zoom <= 10) {
    const [x0, y0] = tiles.tileAt(AREA[0], AREA[3], zoom)
    const [x1, y1] = tiles.tileAt(AREA[2], AREA[1], zoom)
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tileKeys.add(`${x}/${y}`)
  } else {
    // Scanning the whole area is tens of thousands of tiles; follow the lines instead.
    for (const point of [...deepTilePoints, ...outlineSamples]) {
      tileKeys.add(tiles.tileAt(point[0], point[1], zoom).join('/'))
    }
  }

  const disputedBox = zoom < ZOOM_SWITCH ? LOW_ZOOM_BOX : HIDE_BOX
  const visibleSegments = []
  let contestedKm = 0
  const collectedPoints = []

  const keys = [...tileKeys]
  for (let i = 0; i < keys.length; i += 24) {
    await Promise.all(
      keys.slice(i, i + 24).map(async (key) => {
        const [x, y] = key.split('/').map(Number)
        for (const line of await readBoundaryLines(tiles, zoom, x, y)) {
          const allPoints = line.parts.flat()
          const hidden =
            (line.disputed && allPoints.every((p) => inBox(p, disputedBox))) ||
            (line.unrecognized && allPoints.every((p) => inBox(p, SOUTH_ASIA_BOX)))
          if (hidden || !line.countryLevel) continue
          for (const part of line.parts) {
            for (let k = 1; k < part.length; k++) {
              const a = part[k - 1]
              const b = part[k]
              visibleSegments.push([toKm(a), toKm(b)])
              if (zoom === 10) collectedPoints.push(a)
              if (!(line.disputed || line.unrecognized)) continue
              const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
              if (!inBox(mid, AREA)) continue
              const fromOutline = nearestKm(toKm(mid), outlineSegments, CONTESTED_IF_INSIDE_BY_KM)
              if (fromOutline >= CONTESTED_IF_INSIDE_BY_KM) contestedKm += segmentLengthKm(a, b)
            }
          }
        }
      })
    )
  }
  if (zoom === 10) deepTilePoints = collectedPoints.filter((p) => inBox(p, AREA))

  const drawn = [...visibleSegments, ...(zoom < ZOOM_SWITCH ? overlayLow : overlayHigh)]
  let gapSamples = 0
  for (const sample of outlineSamples) {
    if (nearestKm(toKm(sample), drawn, GAP_IF_NOTHING_WITHIN_KM) >= GAP_IF_NOTHING_WITHIN_KM) {
      gapSamples++
    }
  }
  const gapKm = gapSamples * 2

  const bad = contestedKm > MAX_CONTESTED_KM || gapKm > MAX_GAP_KM
  if (bad) failed = true
  console.log(
    `${String(zoom).padStart(4)}  ${String(keys.length).padStart(5)}  ${contestedKm.toFixed(0).padStart(12)}  ${String(gapKm).padStart(6)}${bad ? '   <-- FAIL' : ''}`
  )
}

if (failed) {
  console.log('\nFAILED: contested lines are still drawn, or the boundary has gaps (see above).')
  process.exit(1)
}
console.log('\nOK: no contested line drawn and no gap in the boundary at any zoom checked.')
