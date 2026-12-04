// A slowly turning 3D "Earth at night" globe for the home page, drawn with MapLibre GL JS
// and NASA's Black Marble night-lights imagery (NASA GIBS, free to use, no API key).
// Labels use OpenFreeMap's free font service. MapLibre is loaded from a
// CDN only when the globe scrolls into view, so it adds nothing to the first page load.
// Country borders are hidden on purpose: the globe shows our region pins and the
// Moscow–New Delhi bridge, not political boundaries.

/* eslint-disable @typescript-eslint/no-explicit-any */

const MAPLIBRE_VERSION = '5';
const MAPLIBRE_JS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js`;
const MAPLIBRE_CSS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css`;
// NASA Black Marble 2016: the Earth's city lights at night (credit: NASA GIBS)
const NIGHT_TILES = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

const NIGHT_STYLE = {
  version: 8,
  glyphs: GLYPHS,
  sky: {
    'sky-color': '#0b1d3a',
    'horizon-color': '#60a5fa',
    'fog-color': '#0b1d3a',
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
  },
  sources: {
    night: {
      type: 'raster',
      tiles: [NIGHT_TILES],
      tileSize: 256,
      maxzoom: 8,
      attribution:
        'Imagery: <a href="https://www.earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA GIBS</a> · Black Marble',
    },
  },
  layers: [
    { id: 'space', type: 'background', paint: { 'background-color': '#061026' } },
    {
      id: 'night',
      type: 'raster',
      source: 'night',
      paint: { 'raster-saturation': 0.25, 'raster-contrast': 0.12, 'raster-brightness-max': 1, 'raster-fade-duration': 300 },
    },
  ],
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
}

export interface GlobeHandle {
  destroy: () => void;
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

  const map = new maplibregl.Map({
    container,
    style: NIGHT_STYLE,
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
  // Keep the whole globe inside its box when the screen or layout changes size
  map.on('resize', () => {
    map.setZoom(fitZoom(container));
  });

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

  map.on('style.load', () => {
    try {
      map.setProjection({ type: 'globe' });
    } catch {
      // Older MapLibre: stays flat, still works.
    }

    map.addSource('bridge', {
      type: 'geojson',
      data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: greatCircle(MOSCOW, NEW_DELHI) } },
    });
    map.addLayer({ id: 'bridge-glow', type: 'line', source: 'bridge', paint: { 'line-color': '#fbbf24', 'line-width': 12, 'line-opacity': 0.45, 'line-blur': 6 } });
    map.addLayer({ id: 'bridge-line', type: 'line', source: 'bridge', paint: { 'line-color': '#fde68a', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });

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
        'circle-color': ['match', ['get', 'country'], 'India', '#fb923c', '#60a5fa'],
        'circle-stroke-color': '#0b1d3a',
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
      paint: { 'circle-radius': 7, 'circle-color': '#fbbf24', 'circle-stroke-color': '#fff7d6', 'circle-stroke-width': 3, 'circle-blur': 0.15 },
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
      paint: { 'text-color': '#fef3c7', 'text-halo-color': '#061026', 'text-halo-width': 2 },
    });

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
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
  });

  frame = requestAnimationFrame(spin);

  return {
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(resumeTimer);
      map.remove();
    },
  };
}
