// Helpers for trilingual articles: picking the right language, estimating reading
// time, turning video links into embeddable players, and splitting article text into
// blocks (headings, paragraphs, quotes, lists and [[media:ID]] placements).

import type { ArticleItem, ArticleMedia, Language } from '../types';

export type ArticleField = 'title' | 'heading' | 'excerpt' | 'content' | 'category';

const FIELD_KEYS: Record<ArticleField, Record<Language, keyof ArticleItem>> = {
  title: { en: 'title', ru: 'titleRu', hi: 'titleHi' },
  heading: { en: 'heading', ru: 'headingRu', hi: 'headingHi' },
  excerpt: { en: 'excerpt', ru: 'excerptRu', hi: 'excerptHi' },
  content: { en: 'content', ru: 'contentRu', hi: 'contentHi' },
  category: { en: 'category', ru: 'categoryRu', hi: 'categoryHi' },
};

const FALLBACK_ORDER: Record<Language, Language[]> = {
  en: ['en', 'ru', 'hi'],
  ru: ['ru', 'en', 'hi'],
  hi: ['hi', 'en', 'ru'],
};

/** Text of a field in the wanted language, falling back to another language if empty. */
export function pickArticleText(article: ArticleItem, field: ArticleField, lang: Language): { text: string; lang: Language } {
  for (const l of FALLBACK_ORDER[lang]) {
    const value = article[FIELD_KEYS[field][l]];
    if (typeof value === 'string' && value.trim()) return { text: value, lang: l };
  }
  return { text: '', lang };
}

export function articleFieldKey(field: ArticleField, lang: Language): keyof ArticleItem {
  return FIELD_KEYS[field][lang];
}

/** Which languages have both a title and body text. */
export function articleLanguages(article: ArticleItem): Language[] {
  return (['en', 'ru', 'hi'] as Language[]).filter((l) => {
    const t = article[FIELD_KEYS.title[l]];
    const c = article[FIELD_KEYS.content[l]];
    return typeof t === 'string' && t.trim() && typeof c === 'string' && c.trim();
  });
}

export function estimateReadMinutes(text: string): number {
  const words = text.replace(/\[\[media:[^\]]+\]\]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatArticleDate(date: string, lang: Language): string {
  const d = new Date(`${(date || '').slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  const locale = lang === 'ru' ? 'ru-RU' : lang === 'hi' ? 'hi-IN' : 'en-GB';
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

export function captionFor(media: ArticleMedia, lang: Language): string {
  const c = media.caption || {};
  return (c[lang] || c.en || c.ru || c.hi || '').trim();
}

/** How a video link should be played: an embeddable player address, or a direct file. */
export function videoSource(url: string): { kind: 'iframe' | 'file'; src: string } | null {
  const u = (url || '').trim();
  if (!u) return null;
  const yt = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(u);
  if (yt) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0` };
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/.exec(u);
  if (vimeo) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` };
  const drive = /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/.exec(u);
  if (drive) return { kind: 'iframe', src: `https://drive.google.com/file/d/${drive[1]}/preview` };
  const rutube = /rutube\.ru\/video\/([a-f0-9]+)/i.exec(u);
  if (rutube) return { kind: 'iframe', src: `https://rutube.ru/play/embed/${rutube[1]}` };
  const vk = /vk(?:video)?\.(?:com|ru)\/video(-?\d+)_(\d+)/.exec(u);
  if (vk) return { kind: 'iframe', src: `https://vk.com/video_ext.php?oid=${vk[1]}&id=${vk[2]}&hd=2` };
  if (/^https?:\/\/.+\.(mp4|webm|ogg)(\?.*)?$/i.test(u) || u.startsWith('data:video/') || u.startsWith('blob:')) {
    return { kind: 'file', src: u };
  }
  if (/^https?:\/\/[^\s]+\/embed\//.test(u)) return { kind: 'iframe', src: u };
  return null;
}

export function youtubeThumbnail(url: string): string {
  const yt = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(url || '');
  return yt ? `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` : '';
}

// ---- Article text → blocks -------------------------------------------------------

export type ArticleBlock =
  | { type: 'heading'; text: string; id: string }
  | { type: 'paragraph'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'media'; mediaId: string };

export function slugify(text: string, index: number): string {
  const base = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'section'}-${index}`;
}

/**
 * Writing rules (shown to the admin in the editor):
 *   ## Heading        a section heading
 *   > text            a highlighted quote
 *   - item            a bullet point
 *   [[media:ID]]      a photo or video from the article's media list
 *   **bold**, *italic*, [link text](https://...)
 * A blank line starts a new paragraph.
 */
export function parseArticleBody(text: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = [];
  const lines = (text || '').replace(/\r\n/g, '\n').split('\n');
  let paragraph: string[] = [];
  let list: string[] = [];
  let headingIndex = 0;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: 'paragraph', text: paragraph.join(' ').trim() });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push({ type: 'list', items: list });
      list = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    const media = /^\[\[media:([^\]]+)\]\]$/.exec(line);
    if (!line) {
      flushParagraph();
      flushList();
    } else if (media) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'media', mediaId: media[1].trim() });
    } else if (/^#{2,3}\s+/.test(line)) {
      flushParagraph();
      flushList();
      const headingText = line.replace(/^#{2,3}\s+/, '');
      blocks.push({ type: 'heading', text: headingText, id: slugify(headingText, headingIndex++) });
    } else if (line.startsWith('>')) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'quote', text: line.replace(/^>\s?/, '') });
    } else if (/^[-•]\s+/.test(line)) {
      flushParagraph();
      list.push(line.replace(/^[-•]\s+/, ''));
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}

export type InlinePart =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'italic'; text: string }
  | { kind: 'link'; text: string; href: string };

/** Splits **bold**, *italic* and [link](https://…) markers. Links must start with http(s). */
export function parseInline(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text))) {
    if (m.index > last) parts.push({ kind: 'text', text: text.slice(last, m.index) });
    if (m[1] !== undefined) parts.push({ kind: 'bold', text: m[1] });
    else if (m[2] !== undefined) parts.push({ kind: 'italic', text: m[2] });
    else parts.push({ kind: 'link', text: m[3], href: m[4] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
  return parts;
}

export function newMediaId(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
