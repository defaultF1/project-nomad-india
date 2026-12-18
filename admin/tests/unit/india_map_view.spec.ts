import * as assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  applyIndiaBoundaryView,
  HIGH_ZOOM_HIDE_BOX,
  INDIA_BOUNDARY_LAYER_HIGH,
  INDIA_BOUNDARY_LAYER_LOW,
  INDIA_BOUNDARY_SOURCE_HIGH,
  INDIA_BOUNDARY_SOURCE_LOW,
  INDIA_BOUNDARY_ZOOM_SWITCH,
  LOW_ZOOM_HIDE_BOX,
  SOUTH_ASIA_BOX,
} from '../../app/utils/india_map_view.js'
import type { BaseStylesFile } from '../../types/maps.js'

const ORIGIN = 'http://nomad.local:8080/'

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

/** The low-zoom case, the switch zoom and the high-zoom case of the opacity rule. */
function opacityRule(style: BaseStylesFile, layerId: string) {
  const rule = style.layers.find((l) => l.id === layerId)!.paint['line-opacity']
  assert.deepEqual(rule.slice(0, 2), ['step', ['zoom']])
  return { low: rule[2], switchZoom: rule[3], high: rule[4] }
}

function boxOf(withinRule: any): number[] {
  const ring: number[][] = withinRule[1].coordinates[0]
  const lons = ring.map((c) => c[0])
  const lats = ring.map((c) => c[1])
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]
}

test('hides contested tile lines with an opacity rule and leaves filters untouched', () => {
  const style = applyIndiaBoundaryView(styleWithBoundaries(), ORIGIN)
  const country = style.layers.find((l) => l.id === 'boundaries_country-world')!
  assert.deepEqual(country.filter, ['<=', 'kind_detail', 2])

  for (const [id, visible] of [
    ['boundaries_country-world', 1],
    ['boundaries-world', 0.5],
  ] as const) {
    const { low, switchZoom, high } = opacityRule(style, id)
    assert.equal(switchZoom, INDIA_BOUNDARY_ZOOM_SWITCH)
    for (const branch of [low, high]) {
      assert.equal(branch[0], 'case')
      assert.equal(branch[2], 0)
      // Lines that are not hidden keep the opacity the base style gave them.
      assert.equal(branch[3], visible)
    }
  }
})

test('uses a different disputed-line box below and from zoom 6', () => {
  const style = applyIndiaBoundaryView(styleWithBoundaries(), ORIGIN)
  const { low, high } = opacityRule(style, 'boundaries_country-world')

  for (const [branch, expectedBox] of [
    [low, LOW_ZOOM_HIDE_BOX],
    [high, HIGH_ZOOM_HIDE_BOX],
  ] as const) {
    const [, disputedRule, claimRule] = branch[1]
    assert.deepEqual(disputedRule[1], ['==', ['get', 'disputed'], true])
    assert.deepEqual(boxOf(disputedRule[2]), [...expectedBox])
    assert.deepEqual(claimRule[1], ['==', ['get', 'kind'], 'unrecognized_country'])
    assert.deepEqual(boxOf(claimRule[2]), [...SOUTH_ASIA_BOX])
  }
})

test('the disputed-line boxes never reach Arunachal Pradesh', () => {
  // The McMahon Line and the India-Myanmar border (about 91.5 E eastwards) are
  // tagged disputed in the tiles but are the lines India recognises, so no box
  // may cover them.
  for (const box of [LOW_ZOOM_HIDE_BOX, HIGH_ZOOM_HIDE_BOX]) {
    assert.ok(box[2] < 91, `east edge ${box[2]}`)
    assert.ok(box[1] > 31.5, `south edge ${box[1]}`)
  }
})

test('from zoom 6 the box is exactly two zoom-6 tiles plus the tile buffer', () => {
  // MapLibre's `within` tests a whole tile feature, and from zoom 6 every disputed
  // line of a tile is ONE feature. A box that does not line up with zoom-6 tile
  // edges leaves those merged features, and so the Line of Control, visible.
  const tileEdgeLon = (x: number) => (x / 64) * 360 - 180
  const tileEdgeLat = (y: number) =>
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 64))) * 180) / Math.PI
  const buffer = 0.12
  const [west, south, east, north] = HIGH_ZOOM_HIDE_BOX
  assert.ok(Math.abs(west - (tileEdgeLon(45) - buffer)) < 0.001, `west ${west}`)
  assert.ok(Math.abs(east - (tileEdgeLon(47) + buffer)) < 0.001, `east ${east}`)
  assert.ok(Math.abs(north - (tileEdgeLat(25) + buffer)) < 0.001, `north ${north}`)
  assert.ok(Math.abs(south - (tileEdgeLat(26) - buffer)) < 0.001, `south ${south}`)
})

test('the map scripts use the same boxes as the style', () => {
  const script = readFileSync(join(process.cwd(), 'scripts/india_map_tiles.mjs'), 'utf8')
  const boxIn = (name: string) => {
    const match = script.match(new RegExp(`export const ${name} = (\\[[^\\]]+\\])`))
    assert.ok(match, `${name} not found in india_map_tiles.mjs`)
    return JSON.parse(match[1])
  }
  assert.deepEqual(boxIn('LOW_ZOOM_BOX'), [...LOW_ZOOM_HIDE_BOX])
  assert.deepEqual(boxIn('HIDE_BOX'), [...HIGH_ZOOM_HIDE_BOX])
})

test('adds a low-zoom and a high-zoom overlay directly after the last boundary layer', () => {
  const style = applyIndiaBoundaryView(styleWithBoundaries(), ORIGIN)
  const ids = style.layers.map((l) => l.id)
  const after = ids.indexOf('boundaries-world')
  assert.equal(ids[after + 1], INDIA_BOUNDARY_LAYER_LOW)
  assert.equal(ids[after + 2], INDIA_BOUNDARY_LAYER_HIGH)
  assert.ok(ids.indexOf(INDIA_BOUNDARY_LAYER_HIGH) < ids.indexOf('places_country-world'))

  const sources = style.sources as Record<string, any>
  assert.deepEqual(sources[INDIA_BOUNDARY_SOURCE_LOW], {
    type: 'geojson',
    data: 'http://nomad.local:8080/geodata/india_official_boundary_lines.geojson',
  })
  assert.deepEqual(sources[INDIA_BOUNDARY_SOURCE_HIGH], {
    type: 'geojson',
    data: 'http://nomad.local:8080/geodata/india_official_boundary_lines_z6.geojson',
  })

  const low = style.layers.find((l) => l.id === INDIA_BOUNDARY_LAYER_LOW)!
  const high = style.layers.find((l) => l.id === INDIA_BOUNDARY_LAYER_HIGH)!
  // Exactly one of the two is shown at any zoom.
  assert.equal(low.maxzoom, INDIA_BOUNDARY_ZOOM_SWITCH)
  assert.equal(high.minzoom, INDIA_BOUNDARY_ZOOM_SWITCH)
  for (const overlay of [low, high]) {
    assert.equal(overlay.paint['line-color'], '#adadad')
    assert.equal(overlay.paint['line-width'], 0.7)
  }
})

test('leaves a style with no boundary layers alone', () => {
  const style: BaseStylesFile = {
    version: 8,
    sources: {},
    sprite: '',
    glyphs: '',
    layers: [{ id: 'background', type: 'background' }],
  }
  const result = applyIndiaBoundaryView(style, ORIGIN)
  assert.equal(result.layers.length, 1)
  assert.deepEqual(result.sources, {})
})

test('bundled boundary data: overlay lines exist and India covers its claimed territory', () => {
  for (const file of [
    'india_official_boundary_lines.geojson',
    'india_official_boundary_lines_z6.geojson',
  ]) {
    const lines = JSON.parse(readFileSync(join(process.cwd(), 'public/geodata', file), 'utf8'))
    assert.ok(lines.features.length >= 5, file)
    for (const feature of lines.features) {
      assert.ok(['LineString', 'MultiLineString'].includes(feature.geometry.type))
    }
  }

  const countries = JSON.parse(
    readFileSync(join(process.cwd(), 'resources/geodata/ne_50m_admin_0_countries.geojson'), 'utf8')
  )
  const india = countries.features.find((f: any) => f.properties.ISO_A2 === 'IN')
  let north = -90
  const walk = (c: any): void => {
    if (typeof c[0] === 'number') north = Math.max(north, c[1])
    else c.forEach(walk)
  }
  walk(india.geometry.coordinates)
  // The upstream (de facto) shape stops at 35.5 N; India's own view reaches about 37 N.
  assert.ok(north > 36.5, `India's northern limit is ${north}`)
  assert.equal(
    countries.features.some((f: any) => f.properties.NAME === 'Siachen Glacier'),
    false
  )
})
