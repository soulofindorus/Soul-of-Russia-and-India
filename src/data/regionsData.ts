import { Region } from '../types';
import { russiaRegionsPart1 } from './russiaRegionsPart1';
import { russiaRegionsPart2 } from './russiaRegionsPart2';
import { russiaRegionsPart3 } from './russiaRegionsPart3';
import { indiaRegionsPart1 } from './indiaRegionsPart1';
import { indiaRegionsPart2 } from './indiaRegionsPart2';

export const initialRussianRegions: Region[] = [
  ...russiaRegionsPart1,
  ...russiaRegionsPart2,
  ...russiaRegionsPart3,
];

export const initialIndianRegions: Region[] = [
  ...indiaRegionsPart1,
  ...indiaRegionsPart2,
];

export const regionsData: Region[] = [
  ...initialRussianRegions,
  ...initialIndianRegions,
];

// Many regions were seeded with the same stand-in documentary. A video ID that
// appears on more than 3 built-in regions is treated as a placeholder, so the
// region pop-up shows "Video coming soon" instead of playing an unrelated film.
// Giving a region its own video (via the admin editor) makes the button return.
function extractVideoKey(url?: string): string {
  if (!url) return '';
  const match = /(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/.exec(url);
  return match ? match[1] : url.trim();
}

const videoKeyCounts = new Map<string, number>();
for (const region of regionsData) {
  const key = extractVideoKey(region.videoUrl);
  if (key) videoKeyCounts.set(key, (videoKeyCounts.get(key) || 0) + 1);
}

export const SHARED_PLACEHOLDER_VIDEO_KEYS = new Set(
  [...videoKeyCounts.entries()].filter(([, count]) => count > 3).map(([key]) => key)
);

export function hasOwnRegionVideo(region: Pick<Region, 'videoUrl'>): boolean {
  const key = extractVideoKey(region.videoUrl);
  return Boolean(key) && !SHARED_PLACEHOLDER_VIDEO_KEYS.has(key);
}
