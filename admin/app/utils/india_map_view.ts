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
 * So this:
 *   1. hides contested tile lines inside the north-west box (J&K and Ladakh,
 *      including the parts administered by Pakistan and China), and draws the
 *      boundary India recognises there instead, from
 *      public/geodata/india_official_boundary_lines.geojson (built by
 *      scripts/build_india_geodata.mjs from Natural Earth's India-view data);
 *   2. hides other countries' claim lines across South Asia at low zoom (for
 *      example China's claim line through Arunachal Pradesh).
 *
 * Everything else is left exactly as the tiles draw it. That matters in
 * Arunachal Pradesh: the tiles tag the McMahon Line and the India-Myanmar
 * border there as disputed, but those ARE the lines India recognises, so they
 * must stay visible (hiding every disputed line was tried and left a hole in
 * the India-Myanmar border).
 *
 * Limits, stated plainly: the replacement lines are 1:10 million data and are
 * approximate at street zoom; place labels inside the tiles are not changed;
 * and this is not Survey of India data. It needs a check against Survey of
 * India maps before a public release.
 */

export const INDIA_BOUNDARY_SOURCE = 'india_official_boundaries'
export const INDIA_BOUNDARY_LAYER = 'india_official_boundaries'
export const INDIA_BOUNDARY_GEOJSON_PATH = '/geodata/india_official_boundary_lines.geojson'

function boxPolygon([west, south, east, north]: [number, number, number, number]) {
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

/** Claim lines are hidden inside this box (lon 60-100, lat 5-40). */
const SOUTH_ASIA = boxPolygon([60, 5, 100, 40])

/**
 * Contested lines are swapped for India's inside this box. Keep in sync with
 * NORTH_WEST_BOX in scripts/build_india_geodata.mjs.
 */
const NORTH_WEST = boxPolygon([72, 32.25, 81, 37.4])

const BOUNDARIES_SOURCE_LAYER = 'boundaries'

/** True for a tile boundary line that India does not recognise as drawn. */
const IS_HIDDEN_IN_INDIA_VIEW = [
  'any',
  ['all', ['==', ['get', 'disputed'], true], ['within', NORTH_WEST]],
  ['all', ['==', ['get', 'kind'], 'unrecognized_country'], ['within', SOUTH_ASIA]],
]

/**
 * Mutates and returns `style`. `geojsonUrl` must be an absolute URL: MapLibre
 * loads GeoJSON sources in a worker, where a relative URL has no page to
 * resolve against.
 */
export function applyIndiaBoundaryView(style: BaseStylesFile, geojsonUrl: string): BaseStylesFile {
  let lastBoundaryIndex = -1
  let countryLinePaint: Record<string, unknown> | null = null

  style.layers.forEach((layer, index) => {
    if (layer['source-layer'] !== BOUNDARIES_SOURCE_LAYER || layer.type !== 'line') return
    lastBoundaryIndex = index

    const paint: Record<string, unknown> = { ...(layer.paint ?? {}) }
    if (countryLinePaint === null && String(layer.id).startsWith('boundaries_country')) {
      countryLinePaint = { ...paint }
    }
    // Opacity rather than a filter: it works whatever filter syntax the base
    // style uses, and keeps the layer's own filter untouched.
    paint['line-opacity'] = [
      'case',
      IS_HIDDEN_IN_INDIA_VIEW,
      0,
      (paint['line-opacity'] as unknown) ?? 1,
    ]
    layer.paint = paint
  })

  // No boundary layers in this style (or no map sources yet): nothing to replace.
  if (lastBoundaryIndex === -1) return style

  const sources = style.sources as Record<string, unknown>
  sources[INDIA_BOUNDARY_SOURCE] = { type: 'geojson', data: geojsonUrl }

  const overlay: MapLayer = {
    id: INDIA_BOUNDARY_LAYER,
    type: 'line',
    source: INDIA_BOUNDARY_SOURCE,
    paint: {
      'line-color': '#adadad',
      'line-width': 0.7,
      ...(countryLinePaint ?? {}),
    },
  }

  // After the last boundary layer, so no region's land fill covers the line.
  style.layers.splice(lastBoundaryIndex + 1, 0, overlay)
  return style
}
