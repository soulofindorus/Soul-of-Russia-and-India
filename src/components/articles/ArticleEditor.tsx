import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Bold,
  Italic,
  Heading2,
  Quote,
  List,
  Link2,
  ImagePlus,
  Film,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Circle,
  Star,
  Info,
} from 'lucide-react';
import type { ArticleItem, ArticleMedia, Language } from '../../types';
import { estimateReadMinutes, newMediaId, videoSource, youtubeThumbnail } from '../../utils/articleContent';
import { readFileAsDataUrl, normalizeMediaUrl } from '../../utils/imageUpload';
import { ArticleImage } from './ArticleMediaFrame';

const LANGS: { id: Language; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'ru', label: 'Русский' },
  { id: 'hi', label: 'हिन्दी' },
];

type LangText = { title: string; heading: string; excerpt: string; content: string; category: string };
type Draft = {
  text: Record<Language, LangText>;
  author: string;
  date: string;
  tags: string;
  image: string;
  media: ArticleMedia[];
  kind: 'article' | 'news';
  isFeatured: boolean;
};

const emptyText = (): LangText => ({ title: '', heading: '', excerpt: '', content: '', category: '' });

function draftFrom(article: ArticleItem | null): Draft {
  if (!article) {
    return {
      text: { en: { ...emptyText(), category: 'Culture' }, ru: emptyText(), hi: emptyText() },
      author: 'Sarika Kumari',
      date: new Date().toISOString().slice(0, 10),
      tags: 'Russia, India, Culture',
      image: '',
      media: [],
      kind: 'article',
      isFeatured: false,
    };
  }
  const media = [...(article.media || [])];
  if (article.videoUrl && !media.some((m) => m.url === article.videoUrl)) {
    media.push({ id: newMediaId(), type: 'video', url: article.videoUrl });
  }
  return {
    text: {
      en: { title: article.title || '', heading: article.heading || '', excerpt: article.excerpt || '', content: article.content || '', category: article.category || '' },
      ru: { title: article.titleRu || '', heading: article.headingRu || '', excerpt: article.excerptRu || '', content: article.contentRu || '', category: article.categoryRu || '' },
      hi: { title: article.titleHi || '', heading: article.headingHi || '', excerpt: article.excerptHi || '', content: article.contentHi || '', category: article.categoryHi || '' },
    },
    author: article.author || '',
    date: (article.date || '').slice(0, 10),
    tags: (article.tags || []).join(', '),
    image: article.image || '',
    media,
    kind: article.kind || 'article',
    isFeatured: Boolean(article.isFeatured),
  };
}

const isComplete = (t: LangText) => Boolean(t.title.trim() && t.content.trim());

interface ArticleEditorProps {
  article: ArticleItem | null;
  currentLang: Language;
  onCancel: () => void;
  onSave: (article: ArticleItem) => void;
}

export const ArticleEditor: React.FC<ArticleEditorProps> = ({ article, currentLang, onCancel, onSave }) => {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(article));
  const [tab, setTab] = useState<Language>(currentLang);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const t = draft.text[tab];
  const setText = (patch: Partial<LangText>) =>
    setDraft((d) => ({ ...d, text: { ...d.text, [tab]: { ...d.text[tab], ...patch } } }));
  const setMedia = (fn: (m: ArticleMedia[]) => ArticleMedia[]) => setDraft((d) => ({ ...d, media: fn(d.media) }));

  const words = useMemo(() => t.content.trim().split(/\s+/).filter(Boolean).length, [t.content]);

  /** Wrap the selected text (or insert at the cursor) in the content box. */
  const applyFormat = (before: string, after = '', placeholder = '') => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = t.content.slice(start, end) || placeholder;
    const next = t.content.slice(0, start) + before + selected + after + t.content.slice(end);
    setText({ content: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  /** Start a new line with a prefix such as "## " or "> ". */
  const applyLinePrefix = (prefix: string) => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const lineStart = t.content.lastIndexOf('\n', start - 1) + 1;
    const next = t.content.slice(0, lineStart) + prefix + t.content.slice(lineStart);
    setText({ content: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  };

  const insertMediaToken = (id: string) => {
    const el = contentRef.current;
    const pos = el ? el.selectionStart : t.content.length;
    const token = `\n\n[[media:${id}]]\n\n`;
    setText({ content: t.content.slice(0, pos) + token + t.content.slice(pos) });
  };

  const uploadPhoto = async (file: File, target: 'cover' | 'media') => {
    setError('');
    setBusy(target === 'cover' ? 'Uploading cover…' : 'Uploading photo…');
    try {
      const url = await readFileAsDataUrl(file);
      if (target === 'cover') {
        setDraft((d) => ({ ...d, image: url }));
      } else {
        setMedia((m) => [...m, { id: newMediaId(), type: 'image', url, caption: {} }]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The photo could not be read.');
    } finally {
      setBusy('');
    }
  };

  const addVideo = () => {
    const url = newVideoUrl.trim();
    if (!videoSource(url)) {
      setError('Paste a YouTube, Rutube, VK Video, Vimeo or Google Drive video link, or a direct .mp4 link.');
      return;
    }
    setError('');
    setMedia((m) => [...m, { id: newMediaId(), type: 'video', url, caption: {} }]);
    setNewVideoUrl('');
  };

  const addPhotoUrl = () => {
    const url = newPhotoUrl.trim();
    if (!/^https?:\/\//.test(url)) {
      setError('Paste a full photo link starting with https://');
      return;
    }
    setError('');
    setMedia((m) => [...m, { id: newMediaId(), type: 'image', url: normalizeMediaUrl(url) || url, caption: {} }]);
    setNewPhotoUrl('');
  };

  const moveMedia = (index: number, dir: -1 | 1) =>
    setMedia((m) => {
      const next = [...m];
      const j = index + dir;
      if (j < 0 || j >= next.length) return m;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });

  const removeMedia = (id: string) => {
    // Remove it from the list, and take its placement marker out of every language
    setDraft((d) => {
      const strip = (s: string) => s.replace(new RegExp(`\\n*\\[\\[media:${id}\\]\\]\\n*`, 'g'), '\n\n');
      return {
        ...d,
        media: d.media.filter((x) => x.id !== id),
        text: {
          en: { ...d.text.en, content: strip(d.text.en.content) },
          ru: { ...d.text.ru, content: strip(d.text.ru.content) },
          hi: { ...d.text.hi, content: strip(d.text.hi.content) },
        },
      };
    });
  };

  const handleSave = () => {
    const complete = LANGS.filter((l) => isComplete(draft.text[l.id]));
    if (!complete.length) {
      setError('Write a title and the article text in at least one language.');
      return;
    }
    if (!draft.image.trim()) {
      setError('Add a cover photo: upload one or paste a link.');
      return;
    }
    const main = draft.text.en.content.trim() ? draft.text.en : draft.text[complete[0].id];
    const { en, ru, hi } = draft.text;
    const id =
      article?.id ||
      `art-${(en.title || ru.title || hi.title || 'article')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40)}-${Date.now().toString(36)}`;
    // Fields left empty in English take the first language that has them, so cards never show blanks
    const pick = (key: keyof LangText) => en[key].trim() || ru[key].trim() || hi[key].trim();

    onSave({
      id,
      title: pick('title'),
      titleRu: ru.title.trim() || undefined,
      titleHi: hi.title.trim() || undefined,
      heading: en.heading.trim() || undefined,
      headingRu: ru.heading.trim() || undefined,
      headingHi: hi.heading.trim() || undefined,
      excerpt: pick('excerpt'),
      excerptRu: ru.excerpt.trim() || undefined,
      excerptHi: hi.excerpt.trim() || undefined,
      content: en.content.trim() || main.content.trim(),
      contentRu: ru.content.trim() || undefined,
      contentHi: hi.content.trim() || undefined,
      category: pick('category') || 'Culture',
      categoryRu: ru.category.trim() || undefined,
      categoryHi: hi.category.trim() || undefined,
      author: draft.author.trim() || 'Soul of Russia and India',
      date: draft.date || new Date().toISOString().slice(0, 10),
      readTime: `${estimateReadMinutes(main.content)} min read`,
      image: normalizeMediaUrl(draft.image.trim()) || draft.image.trim(),
      videoUrl: undefined,
      media: draft.media,
      kind: draft.kind,
      tags: draft.tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isFeatured: draft.isFeatured,
    });
  };

  const field = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-amber-500';
  const label = 'mb-1.5 block text-sm font-semibold text-slate-800';
  const fontClass = tab === 'hi' ? 'font-devanagari' : '';

  return (
    <div role="dialog" aria-modal="true" aria-label="Article editor" className="fixed inset-0 z-[75] flex items-stretch justify-center bg-slate-950/70 backdrop-blur-sm sm:p-4">
      <div className="flex w-full max-w-5xl flex-col overflow-hidden bg-[#fffdf8] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-amber-200 bg-white px-5 py-4">
          <div>
            <h2 className="font-cinzel text-xl font-bold text-slate-900">{article ? 'Edit article' : 'Write an article'}</h2>
            <p className="text-xs text-slate-500">Write in English, Russian and Hindi. Readers see the language they choose.</p>
          </div>
          <button onClick={onCancel} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close editor">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-8">
          {/* Type, featured, author, date */}
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <span className={label}>Type</span>
              <div className="flex rounded-xl border border-slate-300 bg-white p-1">
                {(['article', 'news'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, kind: k }))}
                    className={`flex-1 rounded-lg py-1.5 text-sm font-semibold ${draft.kind === k ? 'bg-amber-500 text-slate-950' : 'text-slate-600'}`}
                  >
                    {k === 'article' ? 'Article' : 'News'}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className={label}>Author</span>
              <input className={field} value={draft.author} onChange={(e) => setDraft((d) => ({ ...d, author: e.target.value }))} />
            </label>
            <label className="block">
              <span className={label}>Date</span>
              <input type="date" className={field} value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} />
            </label>
            <label className="flex items-end gap-2 pb-2.5 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                className="h-5 w-5 accent-amber-500"
                checked={draft.isFeatured}
                onChange={(e) => setDraft((d) => ({ ...d, isFeatured: e.target.checked }))}
              />
              <Star className="h-4 w-4 text-amber-500" /> Feature at the top
            </label>
          </div>

          {/* Language tabs */}
          <div className="rounded-3xl border border-amber-200 bg-white p-4 sm:p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap gap-2" role="tablist">
              {LANGS.map((l) => {
                const done = isComplete(draft.text[l.id]);
                return (
                  <button
                    key={l.id}
                    role="tab"
                    aria-selected={tab === l.id}
                    type="button"
                    onClick={() => setTab(l.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                      tab === l.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Circle className="h-4 w-4 text-slate-400" />}
                    {l.label}
                  </button>
                );
              })}
            </div>

            <div className={`grid gap-4 ${fontClass}`} lang={tab}>
              <label className="block">
                <span className={label}>Title</span>
                <input className={`${field} text-lg font-semibold`} value={t.title} onChange={(e) => setText({ title: e.target.value })} />
              </label>
              <label className="block">
                <span className={label}>Subtitle (one line under the title)</span>
                <input className={field} value={t.heading} onChange={(e) => setText({ heading: e.target.value })} />
              </label>
              <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
                <label className="block">
                  <span className={label}>Abstract (2–3 sentences, shown on cards and as "In short")</span>
                  <textarea rows={3} className={field} value={t.excerpt} onChange={(e) => setText({ excerpt: e.target.value })} />
                </label>
                <label className="block">
                  <span className={label}>Category</span>
                  <input className={field} value={t.category} onChange={(e) => setText({ category: e.target.value })} placeholder="Culture" />
                </label>
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800">Article text</span>
                  <span className="text-xs text-slate-500">
                    {words} words · about {estimateReadMinutes(t.content)} min read
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 rounded-t-xl border border-b-0 border-slate-300 bg-slate-50 p-1.5">
                  {[
                    { icon: Heading2, title: 'Section heading', run: () => applyLinePrefix('## ') },
                    { icon: Bold, title: 'Bold', run: () => applyFormat('**', '**', 'bold text') },
                    { icon: Italic, title: 'Italic', run: () => applyFormat('*', '*', 'italic text') },
                    { icon: Quote, title: 'Highlighted quote', run: () => applyLinePrefix('> ') },
                    { icon: List, title: 'Bullet point', run: () => applyLinePrefix('- ') },
                    { icon: Link2, title: 'Link', run: () => applyFormat('[', '](https://)', 'link text') },
                  ].map(({ icon: Icon, title, run }) => (
                    <button key={title} type="button" title={title} aria-label={title} onClick={run} className="rounded-lg p-2 text-slate-700 hover:bg-white hover:shadow-sm">
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
                <textarea
                  ref={contentRef}
                  rows={16}
                  className={`${field} rounded-t-none font-[inherit] leading-relaxed`}
                  value={t.content}
                  onChange={(e) => setText({ content: e.target.value })}
                  placeholder={'Write here. Leave an empty line between paragraphs.\n\n## A section heading\n\n> A quote to highlight'}
                />
                <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Empty line = new paragraph. ## = heading, &gt; = quote, - = bullet. To place a photo or video in the text, click
                  "Place in text" on it below; otherwise it appears in a gallery at the end.
                </p>
              </div>
            </div>
          </div>

          {/* Cover */}
          <div className="rounded-3xl border border-amber-200 bg-white p-4 sm:p-6 shadow-sm space-y-4">
            <h3 className="font-semibold text-slate-900">Cover photo</h3>
            <div className="grid gap-4 sm:grid-cols-[1fr_260px] items-start">
              <div className="space-y-3">
                <input
                  className={field}
                  placeholder="Paste a photo link (https://…)"
                  value={draft.image.startsWith('data:') ? '' : draft.image}
                  onChange={(e) => setDraft((d) => ({ ...d, image: e.target.value }))}
                />
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400">
                  <Upload className="h-4 w-4" /> Upload from device
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadPhoto(f, 'cover');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <div className="aspect-[16/9] overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-amber-300">
                {draft.image ? (
                  <ArticleImage src={draft.image} alt="Cover preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">No cover yet</div>
                )}
              </div>
            </div>
          </div>

          {/* Photos and videos */}
          <div className="rounded-3xl border border-amber-200 bg-white p-4 sm:p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-semibold text-slate-900">Photos and videos</h3>
              <p className="text-sm text-slate-500">Each one gets a framed display with its caption in the reader's language.</p>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-2xl border border-dashed border-slate-300 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <ImagePlus className="h-4 w-4 text-amber-600" /> Add a photo
                </div>
                <div className="flex gap-2">
                  <input className={field} placeholder="Photo link (https://…)" value={newPhotoUrl} onChange={(e) => setNewPhotoUrl(e.target.value)} />
                  <button type="button" onClick={addPhotoUrl} className="rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">
                    Add
                  </button>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-amber-700 hover:text-amber-800">
                  <Upload className="h-4 w-4" /> or upload from device
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      Array.from(e.target.files || []).forEach((f) => void uploadPhoto(f, 'media'));
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <div className="rounded-2xl border border-dashed border-slate-300 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Film className="h-4 w-4 text-amber-600" /> Add a video
                </div>
                <div className="flex gap-2">
                  <input className={field} placeholder="YouTube, Rutube, VK or Drive link" value={newVideoUrl} onChange={(e) => setNewVideoUrl(e.target.value)} />
                  <button type="button" onClick={addVideo} className="rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">
                    Add
                  </button>
                </div>
                <p className="text-xs text-slate-500">Upload the video to YouTube (it can be unlisted) or Google Drive, then paste its link.</p>
              </div>
            </div>

            {busy && <p className="text-sm font-semibold text-amber-700">{busy}</p>}

            {draft.media.length > 0 && (
              <ul className="space-y-3">
                {draft.media.map((m, i) => {
                  const thumb = m.type === 'image' ? m.url : youtubeThumbnail(m.url);
                  const placedIn = LANGS.filter((l) => draft.text[l.id].content.includes(`[[media:${m.id}]]`)).map((l) => l.id.toUpperCase());
                  return (
                    <li key={m.id} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-[120px_1fr_auto]">
                      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-900 ring-1 ring-amber-300">
                        {thumb ? (
                          <ArticleImage src={thumb} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-amber-300">
                            <Film className="h-8 w-8" />
                          </div>
                        )}
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-white">
                          {m.type === 'image' ? 'Photo' : 'Video'}
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {LANGS.map((l) => (
                          <input
                            key={l.id}
                            className={`${field} py-1.5 text-sm ${l.id === 'hi' ? 'font-devanagari' : ''}`}
                            placeholder={`Caption (${l.label})`}
                            value={m.caption?.[l.id] || ''}
                            onChange={(e) =>
                              setMedia((list) => list.map((x) => (x.id === m.id ? { ...x, caption: { ...x.caption, [l.id]: e.target.value } } : x)))
                            }
                          />
                        ))}
                        <input
                          className={`${field} py-1.5 text-sm`}
                          placeholder="Credit (e.g. Photo: Sarika Kumari)"
                          value={m.credit || ''}
                          onChange={(e) => setMedia((list) => list.map((x) => (x.id === m.id ? { ...x, credit: e.target.value } : x)))}
                        />
                      </div>
                      <div className="flex flex-row flex-wrap items-start gap-1.5 sm:flex-col">
                        <button
                          type="button"
                          onClick={() => insertMediaToken(m.id)}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                        >
                          Place in text ({tab.toUpperCase()})
                        </button>
                        {placedIn.length > 0 && <span className="text-[11px] text-emerald-700">In text: {placedIn.join(', ')}</span>}
                        <div className="flex gap-1">
                          <button type="button" onClick={() => moveMedia(i, -1)} className="rounded-lg p-1.5 text-slate-600 hover:bg-white" aria-label="Move up">
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => moveMedia(i, 1)} className="rounded-lg p-1.5 text-slate-600 hover:bg-white" aria-label="Move down">
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => removeMedia(m.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" aria-label="Remove">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <label className="block">
            <span className={label}>Tags (separate with commas)</span>
            <input className={field} value={draft.tags} onChange={(e) => setDraft((d) => ({ ...d, tags: e.target.value }))} />
          </label>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-200 bg-white px-5 py-4">
          <div className="text-sm">
            {error ? (
              <span role="alert" className="font-semibold text-red-700">
                {error}
              </span>
            ) : (
              <span className="text-slate-500">
                Ready in:{' '}
                {LANGS.filter((l) => isComplete(draft.text[l.id]))
                  .map((l) => l.label)
                  .join(', ') || 'no language yet'}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={Boolean(busy)}
              className="rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow hover:from-amber-500 disabled:opacity-60"
            >
              {article ? 'Save changes' : 'Publish'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
