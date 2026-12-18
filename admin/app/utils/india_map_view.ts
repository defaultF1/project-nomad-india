import type { BaseStylesFile, MapLayer } from '../../types/maps.js'

/**
 * India's view of its own borders, applied to the generated map style.
 *
 * The map tiles (Protomaps, built from OpenStreetMap and Natural Earth) draw
 * borders as they are controlled on the ground. In Jammu & Kashmir and Ladakh
 * that shows the Line of Control and the Line of Actual Control as country
 * borders, which is not how India depicts its territory. The tiles tag every
 * contested line `disputed: true`, and claim lines at low zoom
 * `kind: "unrecognized_country"`.
 *
 * So this hides the contested tile lines around Jammu & Kashmir and Ladakh and
 * draws the boundary India recognises there instead, from two files built by
 * scripts/build_india_geodata.mjs. It also hides other countries' claim lines
 * across South Asia at low zoom (for example China's claim line through
 * Arunachal Pradesh). Everything else is left exactly as the tiles draw it.
 *
 * The rule changes at zoom 6 because the tiles do:
 *
 *   Below zoom 6 the tiles come from Natural Earth and each contested line is
 *   its own small feature, so "disputed and inside the north-west box" picks
 *   out exactly the lines to hide.
 *
 *   From zoom 6 the tiles come from OpenStreetMap, which merges every disputed
 *   line of a tile into ONE feature. MapLibre's `within` tests a whole feature,
 *   so a box only works if it lines up with tile edges: a merged feature that
 *   pokes out of the box is not hidden at all (an earlier version of this file
 *   used one box for every zoom and left the whole Line of Control visible at
 *   zoom 6). HIGH_ZOOM_HIDE_BOX is therefore the two zoom-6 tiles that contain
 *   every contested line, grown by the tile buffer. Every tile at zoom 6 or
 *   deeper inside those two tiles has its disputed lines hidden; tiles outside
 *   keep theirs, which is right, because out there the disputed-tagged lines
 *   (the McMahon Line, the India-Myanmar border) are the ones India recognises.
 *
 * Limits, stated plainly: the replacement lines are 1:10 million data and are
 * approximate at street zoom; place labels inside the tiles are not changed;
 * and this is not Survey of India data. scripts/verify_india_map.mjs re-checks
 * the result against live tiles; run it whenever the tiles or this rule change.
 */

export const INDIA_BOUNDARY_SOURCE_LOW = 'india_official_boundaries_low'
export const INDIA_BOUNDARY_SOURCE_HIGH = 'india_official_boundaries'
export const INDIA_BOUNDARY_LAYER_LOW = 'india_official_boundaries_low'
export const INDIA_BOUNDARY_LAYER_HIGH = 'india_official_boundaries'
export const INDIA_BOUNDARY_GEOJSON_PATH_LOW = '/geodata/india_official_boundary_lines.geojson'
export const INDIA_BOUNDARY_GEOJSON_PATH_HIGH = '/geodata/india_official_boundary_lines_z6.geojson'

/** Map zoom at which the tiles switch from Natural Earth to OpenStreetMap lines. */
export const INDIA_BOUNDARY_ZOOM_SWITCH = 6

type Box = [west: number, south: number, east: number, north: number]

// The boxes below MUST match scripts/india_map_tiles.mjs (a unit test checks it).

/** Claim lines are hidden inside this box at every zoom. */
export const SOUTH_ASIA_BOX: Box = [60, 5, 100, 40]

/** Below zoom 6: contested lines are hidden inside this box. */
export const LOW_ZOOM_HIDE_BOX: Box = [72, 32.25, 81, 37.4]

/**
 * From zoom 6: the zoom-6 tiles covering 73.125-84.375 E, 31.952-36.598 N, grown
 * by 0.12 degrees for the tile buffer.
 */
export const HIGH_ZOOM_HIDE_BOX: Box = [73.005, 31.832, 84.495, 36.718]

function boxPolygon([west, south, east, north]: Box) {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ],
    ],
  }
}

const BOUNDARIES_SOURCE_LAYER = 'boundaries'

/** True for a tile boundary line that India does not recognise as drawn. */
function isHiddenRule(disputedBox: Box) {
  return [
    'any',
    ['all', ['==', ['get', 'disputed'], true], ['within', boxPolygon(disputedBox)]],
    [
      'all',
      ['==', ['get', 'kind'], 'unrecognized_country'],
      ['within', boxPolygon(SOUTH_ASIA_BOX)],
    ],
  ]
}

/**
 * Mutates and returns `style`. `origin` is the absolute base URL of this server
 * (for example "http://nomad.local:8080/"): MapLibre loads GeoJSON sources in a
 * worker, where a relative URL has no page to resolve against.
 */
export function applyIndiaBoundaryView(style: BaseStylesFile, origin: string): BaseStylesFile {
  let lastBoundaryIndex = -1
  let countryLinePaint: Record<string, unknown> | null = null

  style.layers.forEach((layer, index) => {
    if (layer['source-layer'] !== BOUNDARIES_SOURCE_LAYER || layer.type !== 'line') return
    lastBoundaryIndex = index

    const paint: Record<string, unknown> = { ...(layer.paint ?? {}) }
    if (countryLinePaint === null && String(layer.id).startsWith('boundaries_country')) {
      countryLinePaint = { ...paint }
    }
    const visibleOpacity = (paint['line-opacity'] as unknown) ?? 1
    // Opacity rather than a filter: it works whatever filter syntax the base
    // style uses, and keeps the layer's own filter untouched.
    paint['line-opacity'] = [
      'step',
      ['zoom'],
      ['case', isHiddenRule(LOW_ZOOM_HIDE_BOX), 0, visibleOpacity],
      INDIA_BOUNDARY_ZOOM_SWITCH,
      ['case', isHiddenRule(HIGH_ZOOM_HIDE_BOX), 0, visibleOpacity],
    ]
    layer.paint = paint
  })

  // No boundary layers in this style (or no map sources yet): nothing to replace.
  if (lastBoundaryIndex === -1) return style

  const sources = style.sources as Record<string, unknown>
  sources[INDIA_BOUNDARY_SOURCE_LOW] = {
    type: 'geojson',
    data: new URL(INDIA_BOUNDARY_GEOJSON_PATH_LOW, origin).toString(),
  }
  sources[INDIA_BOUNDARY_SOURCE_HIGH] = {
    type: 'geojson',
    data: new URL(INDIA_BOUNDARY_GEOJSON_PATH_HIGH, origin).toString(),
  }

  const overlayPaint = {
    'line-color': '#adadad',
    'line-width': 0.7,
    ...(countryLinePaint ?? {}),
  }
  const overlays: MapLayer[] = [
    {
      id: INDIA_BOUNDARY_LAYER_LOW,
      type: 'line',
      source: INDIA_BOUNDARY_SOURCE_LOW,
      maxzoom: INDIA_BOUNDARY_ZOOM_SWITCH,
      paint: { ...overlayPaint },
    },
    {
      id: INDIA_BOUNDARY_LAYER_HIGH,
      type: 'line',
      source: INDIA_BOUNDARY_SOURCE_HIGH,
      minzoom: INDIA_BOUNDARY_ZOOM_SWITCH,
      paint: { ...overlayPaint },
    },
  ]

  // After the last boundary layer, so no region's land fill covers the lines.
  style.layers.splice(lastBoundaryIndex + 1, 0, ...overlays)
  return style
}
