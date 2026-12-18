/**
 * Builds the India-view boundary data used by NOMAD India.
 *
 * Input: three Natural Earth 10m GeoJSON files (public domain), downloaded from
 * https://github.com/nvkelso/natural-earth-vector/tree/master/geojson into one
 * directory:
 *   - ne_10m_admin_0_countries_ind.geojson            (countries, India's point of view)
 *   - ne_10m_admin_0_boundary_lines_land.geojson
 *   - ne_10m_admin_0_boundary_lines_disputed_areas.geojson
 * plus network access to the current Protomaps daily build (read with range
 * requests; only a few hundred small tiles are fetched).
 *
 * Output:
 *   1. public/geodata/india_official_boundary_lines.geojson        (map zoom below 6)
 *   2. public/geodata/india_official_boundary_lines_z6.geojson     (map zoom 6 and up)
 *      The boundary lines India recognises around Jammu & Kashmir and Ladakh.
 *      The map style hides the contested lines that come from the tiles there
 *      and draws these instead (see app/utils/india_map_view.ts).
 *   3. resources/geodata/ne_50m_admin_0_countries.geojson (patched in place)
 *      India, Pakistan and China get their India-view shapes, and the separate
 *      "Siachen Glacier" feature is dropped (it is part of India in this view).
 *      This file drives the country picker's clip region, so an "India" map
 *      extract covers the whole territory India claims.
 *
 * Why two overlay files. Below zoom 6 the tiles are built from Natural Earth
 * and every contested line is its own small feature, so file 1 simply lists the
 * Natural Earth lines whose India-view class is "international boundary". From
 * zoom 6 the tiles are built from OpenStreetMap, which (a) merges all disputed
 * lines of a tile into one feature and (b) tags as disputed several stretches
 * that Natural Earth calls plain international (Khunjerab, Karakoram Pass,
 * Chumar). Hiding the disputed lines there would leave holes, so file 2 is
 * computed against the real tiles: it holds every stretch of India's boundary
 * that has no visible tile line next to it once the contested lines are hidden.
 *
 * Usage (from admin/):
 *   node scripts/build_india_geodata.mjs <dir-with-natural-earth-files>
 * then check the result with:
 *   node scripts/verify_india_map.mjs
 *
 * Natural Earth is drawn at 1:10 million, so these lines are approximate (they
 * can be a kilometre or more off at street zoom). They are NOT Survey of India
 * data. Have the result checked against Survey of India maps before relying on it.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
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
  toKm,
} from './india_map_tiles.mjs'

const inputDir = process.argv[2]
if (!inputDir) {
  console.error('Usage: node scripts/build_india_geodata.mjs <dir-with-natural-earth-files>')
  process.exit(1)
}

const adminDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const PLAIN_INTERNATIONAL = 'International boundary (verify)'

function walk(coords, fn) {
  if (typeof coords[0] === 'number') fn(coords)
  else coords.forEach((c) => walk(c, fn))
}

function bboxOf(geometry) {
  const b = [180, 90, -180, -90]
  walk(geometry.coordinates, ([x, y]) => {
    b[0] = Math.min(b[0], x)
    b[1] = Math.min(b[1], y)
    b[2] = Math.max(b[2], x)
    b[3] = Math.max(b[3], y)
  })
  return b
}

function intersects(a, b) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1]
}

/** Round to 4 decimals (about 11 m), which is far finer than the source data. */
function roundCoords(coords) {
  if (typeof coords[0] === 'number') {
    return [Math.round(coords[0] * 1e4) / 1e4, Math.round(coords[1] * 1e4) / 1e4]
  }
  return coords.map(roundCoords)
}

function writeLines(filename, name, note, features) {
  const path = join(adminDir, 'public', 'geodata', filename)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify({ type: 'FeatureCollection', name, source: note, features }))
  console.log(`Wrote ${features.length} boundary lines to ${path}`)
}

const lineFiles = [
  'ne_10m_admin_0_boundary_lines_land.geojson',
  'ne_10m_admin_0_boundary_lines_disputed_areas.geojson',
]

/** Natural Earth boundary lines that are international boundaries in India's view. */
const indiaViewLines = []
for (const file of lineFiles) {
  for (const feature of readJson(join(inputDir, file)).features) {
    if (!feature.geometry) continue
    const p = feature.properties
    const defaultClass = p.FEATURECLA ?? ''
    // FCLASS_IN is Natural Earth's India-specific override of the feature class.
    const indiaClass = p.FCLASS_IN || defaultClass
    if (!indiaClass.startsWith('International boundary')) continue
    indiaViewLines.push({ feature, defaultClass, bbox: bboxOf(feature.geometry) })
  }
}

// ---- 1. Below zoom 6: Natural Earth lines that the default view shows as disputed ----

const lowLines = indiaViewLines
  // Undisputed international boundaries stay as drawn by the tiles.
  .filter((l) => l.defaultClass !== PLAIN_INTERNATIONAL && intersects(l.bbox, LOW_ZOOM_BOX))
  .map(({ feature, defaultClass }) => ({
    type: 'Feature',
    properties: {
      ne_id: feature.properties.ne_id ?? null,
      ne_default_class: defaultClass,
      left: feature.properties.ADM0_LEFT ?? null,
      right: feature.properties.ADM0_RIGHT ?? null,
      note: feature.properties.NAME || feature.properties.BRK_A3 || null,
    },
    geometry: {
      type: feature.geometry.type,
      coordinates: roundCoords(feature.geometry.coordinates),
    },
  }))

writeLines(
  'india_official_boundary_lines.geojson',
  'india_official_boundary_lines',
  'Natural Earth 10m (public domain), India point of view (FCLASS_IN). Used below zoom 6. Approximate; not Survey of India data.',
  lowLines
)

// ---- 2. Zoom 6 and up: stretches with no visible tile line once contested lines are hidden ----

/** Area searched for stretches that need drawing: the hide box plus a margin. */
const ANALYSIS_BOX = [HIDE_BOX[0] - 2, HIDE_BOX[1] - 1, HIDE_BOX[2] + 1, HIDE_BOX[3] + 1.5]
/** Tile zoom the stretches are computed against (OpenStreetMap-based, fine geometry). */
const ANALYSIS_ZOOM = 10
/** A boundary sample counts as already drawn when a visible tile line is this close. */
const COVERED_WITHIN_KM = 4
/** Each stretch is lengthened by this much at both ends so it meets the tile line. */
const OVERLAP_KM = 3
const SAMPLE_EVERY_KM = 0.5
const MIN_STRETCH_KM = 2

const build = await latestProtomapsBuild()
const tiles = openTiles(build.url)
console.log(`Reading Protomaps build ${build.key} at zoom ${ANALYSIS_ZOOM}...`)

// Sample every India-view boundary line inside the analysis area. A line Natural
// Earth calls plain international can only go missing where tile lines are hidden,
// so those are searched inside the hide box only; that keeps small differences
// between Natural Earth and the tiles elsewhere from adding a second, parallel line.
const sampled = []
for (const { feature, bbox, defaultClass } of indiaViewLines) {
  if (!intersects(bbox, ANALYSIS_BOX)) continue
  const searchBox = defaultClass === PLAIN_INTERNATIONAL ? HIDE_BOX : ANALYSIS_BOX
  const parts =
    feature.geometry.type === 'LineString'
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates
  for (const part of parts) sampled.push({ points: sampleLine(part, SAMPLE_EVERY_KM), searchBox })
}

// Collect the tile boundary lines that stay visible under the India view:
// country-level lines that are not disputed, or that lie outside the hide box.
const neededTiles = new Set()
const tileOf = ([lon, lat]) => tiles.tileAt(lon, lat, ANALYSIS_ZOOM)
for (const { points, searchBox } of sampled) {
  for (const point of points) {
    if (!inBox(point, searchBox)) continue
    // The tile under the sample and its neighbours, so a line just across a tile
    // edge still counts.
    const [x, y] = tileOf(point)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) neededTiles.add(`${x + dx}/${y + dy}`)
    }
  }
}

const visibleSegments = []
const tileKeys = [...neededTiles]
for (let i = 0; i < tileKeys.length; i += 16) {
  await Promise.all(
    tileKeys.slice(i, i + 16).map(async (key) => {
      const [x, y] = key.split('/').map(Number)
      for (const line of await readBoundaryLines(tiles, ANALYSIS_ZOOM, x, y)) {
        if (!line.countryLevel || line.unrecognized) continue
        for (const part of line.parts) {
          for (let k = 1; k < part.length; k++) {
            const hidden = line.disputed && inBox(part[k - 1], HIDE_BOX) && inBox(part[k], HIDE_BOX)
            if (!hidden) visibleSegments.push([toKm(part[k - 1]), toKm(part[k])])
          }
        }
      }
    })
  )
}
console.log(`Read ${tileKeys.length} tiles, ${visibleSegments.length} visible boundary segments`)

// Index visible segments on a coarse grid so each sample only tests nearby ones.
const CELL_KM = 10
const grid = new Map()
const cellKey = (x, y) => `${Math.floor(x / CELL_KM)}:${Math.floor(y / CELL_KM)}`
for (const segment of visibleSegments) {
  const [a, b] = segment
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL_KM / 2)))
  const seen = new Set()
  for (let s = 0; s <= steps; s++) {
    const key = cellKey(a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps)
    if (seen.has(key)) continue
    seen.add(key)
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push(segment)
  }
}

function isCovered(point) {
  const [px, py] = toKm(point)
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const bucket = grid.get(cellKey(px + dx * CELL_KM, py + dy * CELL_KM))
      if (!bucket) continue
      for (const [a, b] of bucket) {
        if (distancePointToSegmentKm([px, py], a, b) < COVERED_WITHIN_KM) return true
      }
    }
  }
  return false
}

const overlapSamples = Math.round(OVERLAP_KM / SAMPLE_EVERY_KM)
const minSamples = Math.round(MIN_STRETCH_KM / SAMPLE_EVERY_KM)
const highLines = []
for (const { points: line, searchBox } of sampled) {
  const needed = line.map((point) => inBox(point, searchBox) && !isCovered(point))
  let start = -1
  for (let i = 0; i <= line.length; i++) {
    if (i < line.length && needed[i]) {
      if (start === -1) start = i
      continue
    }
    if (start === -1) continue
    if (i - start >= minSamples) {
      const from = Math.max(0, start - overlapSamples)
      const to = Math.min(line.length, i + overlapSamples)
      highLines.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: roundCoords(line.slice(from, to)) },
      })
    }
    start = -1
  }
}

writeLines(
  'india_official_boundary_lines_z6.geojson',
  'india_official_boundary_lines_z6',
  `Natural Earth 10m (public domain), India point of view, limited to stretches with no visible line in Protomaps build ${build.key}. Used from zoom 6. Approximate; not Survey of India data.`,
  highLines
)

// ---- 3. India-view country shapes for the country picker ----

const povCountries = readJson(join(inputDir, 'ne_10m_admin_0_countries_ind.geojson'))
const povByA3 = new Map()
for (const feature of povCountries.features) {
  const p = feature.properties
  if (p.TYPE === 'Sovereign country' || p.TYPE === 'Country') povByA3.set(p.ADM0_A3, feature)
}

const countriesPath = join(adminDir, 'resources', 'geodata', 'ne_50m_admin_0_countries.geojson')
const countries = readJson(countriesPath)
const REPLACE = ['IND', 'PAK', 'CHN']

let replaced = 0
countries.features = countries.features.filter((feature) => {
  const p = feature.properties
  if (p.NAME === 'Siachen Glacier') return false
  if (REPLACE.includes(p.ADM0_A3) && (p.TYPE === 'Sovereign country' || p.TYPE === 'Country')) {
    const pov = povByA3.get(p.ADM0_A3)
    if (!pov) throw new Error(`No India-view shape found for ${p.ADM0_A3}`)
    feature.geometry = {
      type: pov.geometry.type,
      coordinates: roundCoords(pov.geometry.coordinates),
    }
    replaced++
  }
  return true
})

if (replaced !== REPLACE.length) {
  throw new Error(`Expected to replace ${REPLACE.length} country shapes, replaced ${replaced}`)
}

writeFileSync(countriesPath, JSON.stringify(countries))
console.log(`Patched ${replaced} country shapes in ${countriesPath}`)
