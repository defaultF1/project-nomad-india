import * as assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  applyIndiaBoundaryView,
  INDIA_BOUNDARY_LAYER,
  INDIA_BOUNDARY_SOURCE,
} from '../../app/utils/india_map_view.js'
import type { BaseStylesFile } from '../../types/maps.js'

const GEOJSON_URL = 'http://nomad.local:8080/geodata/india_official_boundary_lines.geojson'

function styleWithBoundaries(): BaseStylesFile {
  return {
    version: 8,
    sources: { world: { type: 'vector', url: 'pmtiles://http://nomad.local/world.pmtiles' } },
    sprite: '',
    glyphs: '',
    layers: [
      { id: 'background', type: 'background' },
      { 'id': 'earth-world', 'type': 'fill', 'source': 'world', 'source-layer': 'earth' },
      {
        'id': 'boundaries_country-world',
        'type': 'line',
        'source': 'world',
        'source-layer': 'boundaries',
        'filter': ['<=', 'kind_detail', 2],
        'paint': { 'line-color': '#adadad', 'line-width': 0.7 },
      },
      {
        'id': 'boundaries-world',
        'type': 'line',
        'source': 'world',
        'source-layer': 'boundaries',
        'filter': ['>', 'kind_detail', 2],
        'paint': { 'line-color': '#adadad', 'line-width': 0.4, 'line-opacity': 0.5 },
      },
      {
        'id': 'places_country-world',
        'type': 'symbol',
        'source': 'world',
        'source-layer': 'places',
      },
    ],
  }
}

test('hides contested tile lines with an opacity rule and leaves filters untouched', () => {
  const style = applyIndiaBoundaryView(styleWithBoundaries(), GEOJSON_URL)
  const country = style.layers.find((l) => l.id === 'boundaries_country-world')!
  const region = style.layers.find((l) => l.id === 'boundaries-world')!

  assert.deepEqual(country.filter, ['<=', 'kind_detail', 2])
  assert.equal(country.paint['line-opacity'][0], 'case')
  assert.equal(country.paint['line-opacity'][2], 0)
  // Lines that are not hidden keep the opacity the base style gave them.
  assert.equal(country.paint['line-opacity'][3], 1)
  assert.equal(region.paint['line-opacity'][3], 0.5)
})

test('only swaps disputed lines inside the north-west box, not across South Asia', () => {
  const style = applyIndiaBoundaryView(styleWithBoundaries(), GEOJSON_URL)
  const rule = style.layers.find((l) => l.id === 'boundaries_country-world')!.paint[
    'line-opacity'
  ][1]
  const [, disputedRule, claimRule] = rule
  assert.deepEqual(disputedRule[1], ['==', ['get', 'disputed'], true])
  assert.deepEqual(claimRule[1], ['==', ['get', 'kind'], 'unrecognized_country'])

  const lats = (r: any) => r[2][1].coordinates[0].map((c: number[]) => c[1])
  const lons = (r: any) => r[2][1].coordinates[0].map((c: number[]) => c[0])
  // The disputed-line box must stop west of Arunachal Pradesh (about 91.5 E): the
  // McMahon Line and India-Myanmar border there are tagged disputed in the tiles
  // but are the lines India recognises, so they must stay visible.
  assert.ok(Math.max(...lons(disputedRule)) < 91)
  assert.ok(Math.min(...lats(disputedRule)) > 32)
  // The claim-line box covers the whole subcontinent.
  assert.ok(Math.max(...lons(claimRule)) >= 98 && Math.min(...lats(claimRule)) <= 6)
})

test('adds the India boundary overlay directly after the last boundary layer', () => {
  const style = applyIndiaBoundaryView(styleWithBoundaries(), GEOJSON_URL)
  const ids = style.layers.map((l) => l.id)
  assert.equal(ids.indexOf(INDIA_BOUNDARY_LAYER), ids.indexOf('boundaries-world') + 1)
  assert.ok(ids.indexOf(INDIA_BOUNDARY_LAYER) < ids.indexOf('places_country-world'))

  const source = (style.sources as Record<string, any>)[INDIA_BOUNDARY_SOURCE]
  assert.deepEqual(source, { type: 'geojson', data: GEOJSON_URL })

  const overlay = style.layers.find((l) => l.id === INDIA_BOUNDARY_LAYER)!
  assert.equal(overlay.paint['line-color'], '#adadad')
  assert.equal(overlay.paint['line-width'], 0.7)
})

test('leaves a style with no boundary layers alone', () => {
  const style: BaseStylesFile = {
    version: 8,
    sources: {},
    sprite: '',
    glyphs: '',
    layers: [{ id: 'background', type: 'background' }],
  }
  const result = applyIndiaBoundaryView(style, GEOJSON_URL)
  assert.equal(result.layers.length, 1)
  assert.deepEqual(result.sources, {})
})

test('bundled boundary data: overlay lines exist and India covers its claimed territory', () => {
  const lines = JSON.parse(
    readFileSync(
      join(process.cwd(), 'public/geodata/india_official_boundary_lines.geojson'),
      'utf8'
    )
  )
  assert.ok(lines.features.length >= 5)
  for (const feature of lines.features) {
    assert.ok(['LineString', 'MultiLineString'].includes(feature.geometry.type))
  }

  const countries = JSON.parse(
    readFileSync(join(process.cwd(), 'resources/geodata/ne_50m_admin_0_countries.geojson'), 'utf8')
  )
  const india = countries.features.find((f: any) => f.properties.ISO_A2 === 'IN')
  let north = -90
  const walk = (c: any) =>
    typeof c[0] === 'number' ? (north = Math.max(north, c[1])) : c.forEach(walk)
  walk(india.geometry.coordinates)
  // The upstream (de facto) shape stops at 35.5 N; India's own view reaches about 37 N.
  assert.ok(north > 36.5, `India's northern limit is ${north}`)
  assert.equal(
    countries.features.some((f: any) => f.properties.NAME === 'Siachen Glacier'),
    false
  )
})
