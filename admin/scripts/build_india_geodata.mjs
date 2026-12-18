/**
 * Builds the India-view boundary data used by NOMAD India.
 *
 * Input: three Natural Earth 10m GeoJSON files (public domain), downloaded from
 * https://github.com/nvkelso/natural-earth-vector/tree/master/geojson into one
 * directory:
 *   - ne_10m_admin_0_countries_ind.geojson            (countries, India's point of view)
 *   - ne_10m_admin_0_boundary_lines_land.geojson
 *   - ne_10m_admin_0_boundary_lines_disputed_areas.geojson
 *
 * Output:
 *   1. public/geodata/india_official_boundary_lines.geojson
 *      The international boundary lines that India recognises around Jammu &
 *      Kashmir and Ladakh, where Natural Earth's default view shows a dispute.
 *      The map style hides the disputed lines that come from the tiles there
 *      and draws these instead (see app/utils/india_map_view.ts).
 *   2. resources/geodata/ne_50m_admin_0_countries.geojson (patched in place)
 *      India, Pakistan and China get their India-view shapes, and the separate
 *      "Siachen Glacier" feature is dropped (it is part of India in this view).
 *      This file drives the country picker's clip region, so an "India" map
 *      extract now covers the whole territory India claims.
 *
 * Usage (from admin/):
 *   node scripts/build_india_geodata.mjs <dir-with-natural-earth-files>
 *
 * Natural Earth is drawn at 1:10 million, so these lines are approximate (they
 * can be a kilometre or more off at street zoom). They are NOT Survey of India
 * data. Have the result checked against Survey of India maps before a public
 * release.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const inputDir = process.argv[2]
if (!inputDir) {
  console.error('Usage: node scripts/build_india_geodata.mjs <dir-with-natural-earth-files>')
  process.exit(1)
}

const adminDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

// Lines are only swapped inside this box (Jammu & Kashmir and Ladakh, including the
// parts administered by Pakistan and China). Keep in sync with NORTH_WEST_BOX in
// app/utils/india_map_view.ts. Everywhere else the tiles already draw the line
// India recognises (for example the McMahon Line in Arunachal Pradesh), and they
// draw it more precisely than Natural Earth, so nothing is replaced there.
const NORTH_WEST_BOX = [72, 32.25, 81, 37.4]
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

// ---- 1. Boundary lines India recognises, where the default view is disputed ----

const lineFiles = [
  'ne_10m_admin_0_boundary_lines_land.geojson',
  'ne_10m_admin_0_boundary_lines_disputed_areas.geojson',
]

const lines = []
for (const file of lineFiles) {
  const fc = readJson(join(inputDir, file))
  for (const feature of fc.features) {
    if (!feature.geometry) continue
    if (!intersects(bboxOf(feature.geometry), NORTH_WEST_BOX)) continue
    const p = feature.properties
    const defaultClass = p.FEATURECLA ?? ''
    // FCLASS_IN is Natural Earth's India-specific override of the feature class.
    const indiaClass = p.FCLASS_IN || defaultClass
    // Undisputed international boundaries stay as drawn by the (more precise) tiles.
    if (defaultClass === PLAIN_INTERNATIONAL) continue
    if (!indiaClass.startsWith('International boundary')) continue
    lines.push({
      type: 'Feature',
      properties: {
        ne_id: p.ne_id ?? null,
        ne_default_class: defaultClass,
        left: p.ADM0_LEFT ?? null,
        right: p.ADM0_RIGHT ?? null,
        note: p.NAME || p.BRK_A3 || null,
      },
      geometry: { type: feature.geometry.type, coordinates: roundCoords(feature.geometry.coordinates) },
    })
  }
}

const linesPath = join(adminDir, 'public', 'geodata', 'india_official_boundary_lines.geojson')
mkdirSync(dirname(linesPath), { recursive: true })
writeFileSync(
  linesPath,
  JSON.stringify({
    type: 'FeatureCollection',
    name: 'india_official_boundary_lines',
    source:
      'Natural Earth 10m (public domain), India point of view (FCLASS_IN). Approximate; not Survey of India data.',
    features: lines,
  })
)
console.log(`Wrote ${lines.length} boundary lines to ${linesPath}`)

// ---- 2. India-view country shapes for the country picker ----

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
