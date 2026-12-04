// A slowly turning 3D globe for the home page, drawn with MapLibre GL JS, in four looks:
// Earth at night and Blue Marble relief (NASA GIBS imagery, free to use), and two artistic
// styles drawn from OpenStreetMap shapes via OpenFreeMap (gold lacquer, antique atlas).
// No API keys. MapLibre is loaded from a
// CDN only when the globe scrolls into view, so it adds nothing to the first page load.
// Country borders are hidden on purpose: the globe shows our region pins and the
// Moscow–New Delhi bridge, not political boundaries.

/* eslint-disable @typescript-eslint/no-explicit-any */

const MAPLIBRE_VERSION = '5';
const MAPLIBRE_JS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js`;
const MAPLIBRE_CSS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css`;
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const OPENFREEMAP = 'https://tiles.openfreemap.org/planet';
const NASA_CREDIT = 'Imagery: <a href="https://www.earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA GIBS</a>';
const OSM_CREDIT =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

export type GlobeStyleName = 'night' | 'gold' | 'atlas' | 'relief';

interface GlobeTheme {
  pinRussia: string;
  pinIndia: string;
  pinStroke: string;
  arcGlow: string;
  arcLine: string;
  capital: string;
  label: string;
  labelHalo: string;
}

const DARK_THEME: GlobeTheme = {
  pinRussia: '#60a5fa',
  pinIndia: '#fb923c',
  pinStroke: '#0b1d3a',
  arcGlow: '#fbbf24',
  arcLine: '#fde68a',
  capital: '#fbbf24',
  label: '#fef3c7',
  labelHalo: '#061026',
};

const LIGHT_THEME: GlobeTheme = {
  pinRussia: '#1d4ed8',
  pinIndia: '#c2410c',
  pinStroke: '#fffaf0',
  arcGlow: '#f59e0b',
  arcLine: '#9a3412',
  capital: '#b45309',
  label: '#3b2a14',
  labelHalo: '#fff7e6',
};

/** Lines of latitude and longitude every 20°, for the artistic map styles. */
function graticule(): any {
  const features: any[] = [];
  for (let lon = -180; lon < 180; lon += 20) {
    const coords: [number, number][] = [];
    for (let lat = -80; lat <= 80; lat += 4) coords.push([lon, lat]);
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  for (let lat = -60; lat <= 60; lat += 20) {
    const coords: [number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 4) coords.push([lon, lat]);
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  return { type: 'FeatureCollection', features };
}

/** A map style drawn from OpenStreetMap shapes: land, sea, coastlines and ice, in our own colours. */
function vectorArtStyle(o: {
  land: string;
  sea: string;
  coast: string;
  coastWidth: number;
  coastGlow?: string;
  ice: string;
  grid: string;
  gridOpacity: number;
  horizon: string;
  sky: string;
  ripples?: string;
}): any {
  const layers: any[] = [
    { id: 'land', type: 'background', paint: { 'background-color': o.land } },
    { id: 'sea', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': o.sea, 'fill-antialias': true } },
    {
      id: 'ice',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'ice'],
      paint: { 'fill-color': o.ice, 'fill-opacity': 0.9 },
    },
    {
      id: 'grid',
      type: 'line',
      source: 'graticule',
      paint: { 'line-color': o.grid, 'line-opacity': o.gridOpacity, 'line-width': 0.7, 'line-dasharray': [3, 3] },
    },
  ];
  if (o.ripples) {
    // Engraved "water lining" along the coast, as on old printed maps
    [3, 6, 10].forEach((offset, i) =>
      layers.push({
        id: `ripple-${i}`,
        type: 'line',
        source: 'omt',
        'source-layer': 'water',
        paint: { 'line-color': o.ripples, 'line-width': 0.6, 'line-opacity': 0.45 - i * 0.12, 'line-offset': offset },
      })
    );
  }
  if (o.coastGlow) {
    layers.push({
      id: 'coast-glow',
      type: 'line',
      source: 'omt',
      'source-layer': 'water',
      paint: { 'line-color': o.coastGlow, 'line-width': 6, 'line-opacity': 0.3, 'line-blur': 4 },
    });
  }
  layers.push({
    id: 'coast',
    type: 'line',
    source: 'omt',
    'source-layer': 'water',
    paint: { 'line-color': o.coast, 'line-width': o.coastWidth },
  });
  return {
    version: 8,
    glyphs: GLYPHS,
    sky: {
      'sky-color': o.sky,
      'horizon-color': o.horizon,
      'fog-color': o.sky,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
    },
    sources: {
      omt: { type: 'vector', url: OPENFREEMAP, attribution: OSM_CREDIT },
      graticule: { type: 'geojson', data: graticule() },
    },
    layers,
  };
}

function rasterStyle(tiles: string, credit: string, bg: string, horizon: string, sky: string, paint: any = {}): any {
  return {
    version: 8,
    glyphs: GLYPHS,
    sky: {
      'sky-color': sky,
      'horizon-color': horizon,
      'fog-color': sky,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
    },
    sources: { imagery: { type: 'raster', tiles: [tiles], tileSize: 256, maxzoom: 8, attribution: credit } },
    layers: [
      { id: 'space', type: 'background', paint: { 'background-color': bg } },
      { id: 'imagery', type: 'raster', source: 'imagery', paint: { 'raster-fade-duration': 300, ...paint } },
    ],
  };
}

export const GLOBE_STYLES: Record<GlobeStyleName, { build: () => any; theme: GlobeTheme }> = {
  // Earth at night: NASA Black Marble city lights
  night: {
    build: () =>
      rasterStyle(
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png',
        `${NASA_CREDIT} · Black Marble`,
        '#061026',
        '#60a5fa',
        '#0b1d3a',
        { 'raster-saturation': 0.25, 'raster-contrast': 0.12 }
      ),
    theme: DARK_THEME,
  },
  // Gold and lacquer: gold-leaf continents on a midnight-blue sea, like Palekh lacquer boxes and Mughal miniatures
  gold: {
    build: () =>
      vectorArtStyle({
        land: '#c9a043',
        sea: '#0a1a36',
        coast: '#fde68a',
        coastWidth: 1.1,
        coastGlow: '#fbbf24',
        ice: '#f1deb0',
        grid: '#d4af37',
        gridOpacity: 0.22,
        horizon: '#d4af37',
        sky: '#0a1a36',
      }),
    theme: DARK_THEME,
  },
  // Antique atlas: parchment land, engraved coastlines, sepia grid
  atlas: {
    build: () =>
      vectorArtStyle({
        land: '#ecdcb3',
        sea: '#a7c4be',
        coast: '#5c4326',
        coastWidth: 0.9,
        ice: '#fbf7ea',
        grid: '#7a5a2e',
        gridOpacity: 0.35,
        horizon: '#f3e3bd',
        sky: '#f6ead0',
        ripples: '#4b6b66',
      }),
    theme: LIGHT_THEME,
  },
  // Blue Marble relief: NASA's daytime Earth with mountains and sea-floor shading
  relief: {
    build: () =>
      rasterStyle(
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
        `${NASA_CREDIT} · Blue Marble`,
        '#061026',
        '#93c5fd',
        '#0b1d3a',
        { 'raster-saturation': 0.1 }
      ),
    theme: DARK_THEME,
  },
};

const MOSCOW: [number, number] = [37.6173, 55.7558];
const NEW_DELHI: [number, number] = [77.209, 28.6139];

export interface GlobePin {
  id: string;
  name: string;
  country: 'Russia' | 'India' | string;
  lat: number;
  lng: number;
}

export interface GlobeOptions {
  pins: GlobePin[];
  onSelectPin?: (id: string) => void;
  autoRotate?: boolean;
  style?: GlobeStyleName;
}

export interface GlobeHandle {
  destroy: () => void;
  setStyle: (name: GlobeStyleName) => void;
}

let maplibrePromise: Promise<any> | null = null;

function loadMapLibre(): Promise<any> {
  const w = window as any;
  if (w.maplibregl) return Promise.resolve(w.maplibregl);
  if (maplibrePromise) return maplibrePromise;

  maplibrePromise = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${MAPLIBRE_CSS}"]`)) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = MAPLIBRE_CSS;
      document.head.appendChild(css);
    }
    const script = document.createElement('script');
    script.src = MAPLIBRE_JS;
    script.async = true;
    script.onload = () => (w.maplibregl ? resolve(w.maplibregl) : reject(new Error('MapLibre missing')));
    script.onerror = () => {
      maplibrePromise = null;
      reject(new Error('MapLibre failed to load'));
    };
    document.head.appendChild(script);
  });
  return maplibrePromise;
}

/** Points along the shortest path over the globe between two places. */
function greatCircle(from: [number, number], to: [number, number], steps = 64): [number, number][] {
  const rad = Math.PI / 180;
  const [lon1, lat1] = [from[0] * rad, from[1] * rad];
  const [lon2, lat2] = [to[0] * rad, to[1] * rad];
  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2
      )
    );
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const a = Math.sin((1 - f) * d) / Math.sin(d);
    const b = Math.sin(f * d) / Math.sin(d);
    const x = a * Math.cos(lat1) * Math.cos(lon1) + b * Math.cos(lat2) * Math.cos(lon2);
    const y = a * Math.cos(lat1) * Math.sin(lon1) + b * Math.cos(lat2) * Math.sin(lon2);
    const z = a * Math.sin(lat1) + b * Math.sin(lat2);
    points.push([Math.atan2(y, x) / rad, Math.atan2(z, Math.sqrt(x * x + y * y)) / rad]);
  }
  return points;
}

/** Zoom at which the whole globe fills `fraction` of the box (globe diameter = 512 * 2^zoom / π px). */
function fitZoom(container: HTMLElement, fraction = 0.86): number {
  const size = Math.max(160, Math.min(container.clientWidth, container.clientHeight || container.clientWidth));
  return Math.log2((fraction * size * Math.PI) / 512);
}

export async function mountGlobe(container: HTMLElement, options: GlobeOptions): Promise<GlobeHandle> {
  const maplibregl = await loadMapLibre();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const autoRotate = options.autoRotate !== false && !reduceMotion;

  let styleName: GlobeStyleName = options.style && GLOBE_STYLES[options.style] ? options.style : 'atlas';

  const map = new maplibregl.Map({
    container,
    style: GLOBE_STYLES[styleName].build(),
    center: [60, 38],
    zoom: fitZoom(container),
    attributionControl: { compact: true },
    dragRotate: false,
    pitchWithRotate: false,
    renderWorldCopies: false,
  });
  map.scrollZoom.disable();
  map.touchZoomRotate.disable();
  map.doubleClickZoom.disable();
  // Keep the whole globe inside its box. The box can still be growing when the map is
  // created (fonts, images and layout settling), and the map would keep its first, smaller
  // drawing area and slice off the poles, so watch the box itself and redraw at its real size.
  let lastSize = '';
  const refit = () => {
    const size = `${container.clientWidth}x${container.clientHeight}`;
    if (size === lastSize) return;
    lastSize = size;
    map.resize();
    map.setZoom(fitZoom(container));
  };
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => refit()) : null;
  resizeObserver?.observe(container);
  map.on('load', refit);
  window.addEventListener('resize', refit);

  let userBusy = false;
  let destroyed = false;
  let frame = 0;
  let resumeTimer: number | undefined;

  const spin = () => {
    if (destroyed) return;
    if (autoRotate && !userBusy && !map.isMoving()) {
      const c = map.getCenter();
      map.setCenter([c.lng + 0.06, c.lat]);
    }
    frame = requestAnimationFrame(spin);
  };

  const pause = () => {
    userBusy = true;
    window.clearTimeout(resumeTimer);
  };
  const resumeLater = () => {
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => {
      userBusy = false;
    }, 2500);
  };
  map.on('mousedown', pause);
  map.on('touchstart', pause);
  map.on('mouseup', resumeLater);
  map.on('touchend', resumeLater);
  map.on('dragend', resumeLater);

  // Our own layers (arc, region dots, capitals) are added after every style load,
  // so they come back when the visitor switches the globe's look.
  map.on('style.load', () => {
    const theme = GLOBE_STYLES[styleName].theme;
    try {
      map.setProjection({ type: 'globe' });
    } catch {
      // Older MapLibre: stays flat, still works.
    }

    map.addSource('bridge', {
      type: 'geojson',
      data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: greatCircle(MOSCOW, NEW_DELHI) } },
    });
    map.addLayer({ id: 'bridge-glow', type: 'line', source: 'bridge', paint: { 'line-color': theme.arcGlow, 'line-width': 12, 'line-opacity': 0.45, 'line-blur': 6 } });
    map.addLayer({ id: 'bridge-line', type: 'line', source: 'bridge', paint: { 'line-color': theme.arcLine, 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });

    map.addSource('pins', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: options.pins
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
          .map((p) => ({
            type: 'Feature',
            properties: { id: p.id, name: p.name, country: p.country },
            geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
          })),
      },
    });
    map.addLayer({
      id: 'pins',
      type: 'circle',
      source: 'pins',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 3, 4, 6],
        'circle-color': ['match', ['get', 'country'], 'India', theme.pinIndia, theme.pinRussia],
        'circle-stroke-color': theme.pinStroke,
        'circle-stroke-width': 1.2,
        'circle-opacity': 0.92,
      },
    });

    map.addSource('capitals', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', properties: { label: 'Moscow' }, geometry: { type: 'Point', coordinates: MOSCOW } },
          { type: 'Feature', properties: { label: 'New Delhi' }, geometry: { type: 'Point', coordinates: NEW_DELHI } },
        ],
      },
    });
    map.addLayer({
      id: 'capitals',
      type: 'circle',
      source: 'capitals',
      paint: { 'circle-radius': 7, 'circle-color': theme.capital, 'circle-stroke-color': '#fff7d6', 'circle-stroke-width': 3, 'circle-blur': 0.15 },
    });
    map.addLayer({
      id: 'capital-labels',
      type: 'symbol',
      source: 'capitals',
      layout: {
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 13,
        'text-offset': [0, 1.3],
        'text-anchor': 'top',
      },
      paint: { 'text-color': theme.label, 'text-halo-color': theme.labelHalo, 'text-halo-width': 2 },
    });
  });

  // Pointer handlers are registered once (they target the 'pins' layer whatever the style)
  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
  {
    map.on('mouseenter', 'pins', (e: any) => {
      map.getCanvas().style.cursor = 'pointer';
      const f = e.features?.[0];
      if (f) popup.setLngLat(f.geometry.coordinates).setText(f.properties.name).addTo(map);
      pause();
    });
    map.on('mouseleave', 'pins', () => {
      map.getCanvas().style.cursor = '';
      popup.remove();
      resumeLater();
    });
    map.on('click', 'pins', (e: any) => {
      const id = e.features?.[0]?.properties?.id;
      if (id && options.onSelectPin) options.onSelectPin(id);
    });
  }

  frame = requestAnimationFrame(spin);

  return {
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(resumeTimer);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', refit);
      map.remove();
    },
    setStyle: (name: GlobeStyleName) => {
      if (!GLOBE_STYLES[name] || name === styleName) return;
      styleName = name;
      map.setStyle(GLOBE_STYLES[name].build(), { diff: false });
    },
  };
}
