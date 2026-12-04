import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Check,
  Link2,
  Send,
  Volume2,
  Square,
  Minus,
  Plus,
  Edit3,
  Trash2,
  Languages,
  ListTree,
  Images,
} from 'lucide-react';
import type { ArticleItem, ArticleMedia, Language } from '../../types';
import {
  pickArticleText,
  articleLanguages,
  estimateReadMinutes,
  formatArticleDate,
  parseArticleBody,
  parseInline,
  type ArticleBlock,
} from '../../utils/articleContent';
import { ArticleImage, ArticlePhotoFrame, ArticleVideoFrame, ArticleLightbox } from './ArticleMediaFrame';

const LANG_NAMES: Record<Language, string> = { en: 'English', ru: 'Русский', hi: 'हिन्दी' };
const SPEECH_LANG: Record<Language, string> = { en: 'en-IN', ru: 'ru-RU', hi: 'hi-IN' };
const FONT_SIZES = [17, 19, 21, 23];

interface ArticleReaderProps {
  article: ArticleItem;
  allArticles: ArticleItem[];
  currentLang: Language;
  isAdmin: boolean;
  onBack: () => void;
  onOpenArticle: (id: string) => void;
  onLanguageChange?: (lang: Language) => void;
  onEdit: (article: ArticleItem) => void;
  onDelete: (article: ArticleItem) => void;
}

const InlineText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {parseInline(text).map((part, i) => {
      if (part.kind === 'bold') return <strong key={i}>{part.text}</strong>;
      if (part.kind === 'italic') return <em key={i}>{part.text}</em>;
      if (part.kind === 'link')
        return (
          <a key={i} href={part.href} target="_blank" rel="noopener noreferrer">
            {part.text}
          </a>
        );
      return <React.Fragment key={i}>{part.text}</React.Fragment>;
    })}
  </>
);

/** Older articles have one cover image and one video; newer ones have a media list. */
function collectMedia(article: ArticleItem): ArticleMedia[] {
  const media = [...(article.media || [])];
  if (article.videoUrl && !media.some((m) => m.url === article.videoUrl)) {
    media.push({ id: 'legacy-video', type: 'video', url: article.videoUrl });
  }
  return media;
}

export const ArticleReader: React.FC<ArticleReaderProps> = ({
  article,
  allArticles,
  currentLang,
  isAdmin,
  onBack,
  onOpenArticle,
  onLanguageChange,
  onEdit,
  onDelete,
}) => {
  const L = (en: string, ru: string, hi: string) => (currentLang === 'ru' ? ru : currentLang === 'hi' ? hi : en);

  const title = pickArticleText(article, 'title', currentLang);
  const heading = pickArticleText(article, 'heading', currentLang);
  const excerpt = pickArticleText(article, 'excerpt', currentLang);
  const content = pickArticleText(article, 'content', currentLang);
  const category = pickArticleText(article, 'category', currentLang);
  const shownLang = content.lang;
  const available = articleLanguages(article);
  const isFallback = shownLang !== currentLang;

  const media = useMemo(() => collectMedia(article), [article]);
  const blocks = useMemo(() => parseArticleBody(content.text), [content.text]);
  const placedIds = useMemo(
    () => new Set(blocks.filter((b): b is Extract<ArticleBlock, { type: 'media' }> => b.type === 'media').map((b) => b.mediaId)),
    [blocks]
  );
  const unplaced = media.filter((m) => !placedIds.has(m.id));
  const photos = media.filter((m) => m.type === 'image');
  const headings = blocks.filter((b): b is Extract<ArticleBlock, { type: 'heading' }> => b.type === 'heading');
  const minutes = estimateReadMinutes(content.text);

  const [fontStep, setFontStep] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('sri_article_font_step'));
      return Number.isFinite(saved) && saved >= 0 && saved < FONT_SIZES.length ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [progress, setProgress] = useState(0);
  const [activeHeading, setActiveHeading] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Start at the top when an article opens
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [article.id]);

  useEffect(() => {
    try {
      localStorage.setItem('sri_article_font_step', String(fontStep));
    } catch {
      // ignore
    }
  }, [fontStep]);

  // Reading progress bar
  useEffect(() => {
    const onScroll = () => {
      const el = bodyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.6;
      const done = Math.min(Math.max(-rect.top + window.innerHeight * 0.2, 0), Math.max(total, 1));
      setProgress(Math.round((done / Math.max(total, 1)) * 100));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [article.id, shownLang]);

  // Highlight the section being read in the table of contents
  useEffect(() => {
    if (!headings.length || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveHeading(visible[0].target.id);
      },
      { rootMargin: '-15% 0px -70% 0px' }
    );
    headings.forEach((h) => {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [headings]);

  // Stop reading aloud when leaving the article or switching language
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [article.id, shownLang]);

  const toggleListen = () => {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    const plain = [title.text, heading.text, excerpt.text, content.text]
      .join('. ')
      .replace(/\[\[media:[^\]]+\]\]/g, ' ')
      .replace(/[#>*_[\]()]/g, ' ');
    // Speak in short chunks: some browsers stop long utterances part-way
    const chunks = plain.match(/[^.!?।]+[.!?।]?/g) || [plain];
    synth.cancel();
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk.trim());
      u.lang = SPEECH_LANG[shownLang];
      u.rate = 0.95;
      if (i === chunks.length - 1) u.onend = () => setSpeaking(false);
      synth.speak(u);
    });
    setSpeaking(true);
  };

  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/articles/${encodeURIComponent(article.id)}` : '';
  const shareText = encodeURIComponent(title.text);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const related = useMemo(() => {
    const score = (a: ArticleItem) =>
      (a.category === article.category ? 2 : 0) + a.tags.filter((t) => article.tags.includes(t)).length;
    return allArticles
      .filter((a) => a.id !== article.id)
      .map((a) => ({ a, s: score(a) }))
      .sort((x, y) => y.s - x.s || (x.a.date < y.a.date ? 1 : -1))
      .slice(0, 3)
      .map((x) => x.a);
  }, [allArticles, article]);

  const sorted = useMemo(() => [...allArticles].sort((a, b) => (a.date < b.date ? 1 : -1)), [allArticles]);
  const position = sorted.findIndex((a) => a.id === article.id);
  const newer = position > 0 ? sorted[position - 1] : null;
  const older = position >= 0 && position < sorted.length - 1 ? sorted[position + 1] : null;

  const openPhoto = (m: ArticleMedia) => {
    const i = photos.findIndex((p) => p.id === m.id);
    if (i >= 0) setLightboxIndex(i);
  };

  const renderMedia = (m: ArticleMedia, compact = false) =>
    m.type === 'video' ? (
      <ArticleVideoFrame key={m.id} media={m} lang={shownLang} compact={compact} />
    ) : (
      <ArticlePhotoFrame key={m.id} media={m} lang={shownLang} onOpen={() => openPhoto(m)} compact={compact} />
    );

  let firstParagraphDone = false;

  return (
    <article className="relative w-full" lang={shownLang}>
      {/* Reading progress */}
      <div className="fixed left-0 top-0 z-[70] h-1 w-full bg-transparent" aria-hidden="true">
        <div className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 transition-[width] duration-150" style={{ width: `${progress}%` }} />
      </div>

      {/* ---------- Header ---------- */}
      <header className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/90 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-amber-500 hover:text-amber-700"
          >
            <ArrowLeft className="h-4 w-4" />
            {L('All articles & news', 'Все статьи и новости', 'सभी लेख और समाचार')}
          </button>
          {isAdmin && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onEdit(article)}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Edit3 className="h-4 w-4" /> {L('Edit', 'Редактировать', 'संपादित करें')}
              </button>
              <button
                onClick={() => onDelete(article)}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" /> {L('Delete', 'Удалить', 'हटाएँ')}
              </button>
            </div>
          )}
        </div>

        <div className="mt-6 overflow-hidden rounded-[2rem] bg-white p-2 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.6)] ring-1 ring-amber-400/40">
          <div className="relative aspect-[16/9] max-h-[540px] w-full overflow-hidden rounded-[1.6rem] bg-slate-900">
            <ArticleImage src={article.image} alt={title.text} eager className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-10 space-y-3 sm:space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950">
                  {article.kind === 'news' ? L('News', 'Новости', 'समाचार') : L('Article', 'Статья', 'लेख')}
                </span>
                {category.text && (
                  <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur">{category.text}</span>
                )}
              </div>
              <h1 className="article-title max-w-4xl text-2xl sm:text-4xl lg:text-5xl font-bold leading-tight text-white drop-shadow">
                {title.text}
              </h1>
              {heading.text && <p className="article-reading max-w-3xl text-base sm:text-xl text-slate-200 leading-snug">{heading.text}</p>}
            </div>
          </div>
        </div>

        {/* Meta row */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 px-1">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-sm font-bold text-white shadow">
              {(article.author || 'S').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </span>
            <div className="text-sm">
              <div className="font-semibold text-slate-900">{article.author}</div>
              <div className="flex flex-wrap items-center gap-x-3 text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {formatArticleDate(article.date, currentLang)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> {minutes} {L('min read', 'мин чтения', 'मिनट पढ़ें')}
                </span>
              </div>
            </div>
          </div>

          {/* Language switch for this article */}
          <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 p-1 shadow-sm">
            <Languages className="ml-2 h-4 w-4 text-amber-600" />
            {(['en', 'ru', 'hi'] as Language[]).map((l) => {
              const has = available.includes(l);
              const active = l === shownLang;
              return (
                <button
                  key={l}
                  disabled={!has || !onLanguageChange}
                  onClick={() => onLanguageChange?.(l)}
                  title={has ? LANG_NAMES[l] : `${LANG_NAMES[l]}: ${L('not translated yet', 'перевода пока нет', 'अनुवाद अभी उपलब्ध नहीं')}`}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                    active ? 'bg-amber-500 text-slate-950' : has ? 'text-slate-700 hover:bg-amber-50' : 'text-slate-300 line-through cursor-not-allowed'
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>

        {isFallback && (
          <p className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {L(
              `This article isn't available in English yet, so it is shown in ${LANG_NAMES[shownLang]}.`,
              `Эта статья пока не переведена на русский, поэтому она показана на языке: ${LANG_NAMES[shownLang]}.`,
              `यह लेख अभी हिंदी में उपलब्ध नहीं है, इसलिए इसे ${LANG_NAMES[shownLang]} में दिखाया गया है।`
            )}
          </p>
        )}
      </header>

      {/* ---------- Body ---------- */}
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_240px] lg:px-8">
        <div ref={bodyRef} className="min-w-0 rounded-[2rem] bg-[#fffdf8] p-5 sm:p-10 shadow-[0_30px_80px_-45px_rgba(15,23,42,0.55)] ring-1 ring-amber-200/70">
          {/* Reading tools */}
          <div className="sticky top-16 sm:top-24 z-20 -mx-1 mb-8 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur">
            <div className="flex items-center rounded-full border border-slate-200">
              <button
                onClick={() => setFontStep((s) => Math.max(0, s - 1))}
                className="rounded-l-full px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                disabled={fontStep === 0}
                aria-label={L('Smaller text', 'Меньше текст', 'छोटा अक्षर')}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-1 text-xs font-bold text-slate-600">Aa</span>
              <button
                onClick={() => setFontStep((s) => Math.min(FONT_SIZES.length - 1, s + 1))}
                className="rounded-r-full px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                disabled={fontStep === FONT_SIZES.length - 1}
                aria-label={L('Larger text', 'Крупнее текст', 'बड़ा अक्षर')}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {'speechSynthesis' in window && (
              <button
                onClick={toggleListen}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${
                  speaking ? 'bg-rose-600 text-white' : 'border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                {speaking ? L('Stop', 'Стоп', 'रोकें') : L('Listen', 'Слушать', 'सुनें')}
              </button>
            )}
            <span className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
            <a
              href={`https://wa.me/?text=${shareText}%20${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              WhatsApp
            </a>
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-400"
            >
              <Send className="h-3.5 w-3.5" /> Telegram
            </a>
            <a
              href={`https://vk.com/share.php?url=${encodeURIComponent(shareUrl)}&title=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-600"
            >
              VK
            </a>
            <button
              onClick={copyLink}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
              {copied ? L('Copied', 'Скопировано', 'कॉपी हुआ') : L('Copy link', 'Ссылка', 'लिंक कॉपी')}
            </button>
          </div>

          {/* Abstract */}
          {excerpt.text && (
            <aside className="mb-10 rounded-3xl border border-amber-300/70 bg-gradient-to-br from-amber-50 to-orange-50/60 p-6 sm:p-8">
              <div className="mb-2 text-xs font-extrabold uppercase tracking-[0.2em] text-amber-700">
                {L('In short', 'Кратко', 'संक्षेप में')}
              </div>
              <p className="article-reading text-lg sm:text-xl leading-relaxed text-slate-800">
                <InlineText text={excerpt.text} />
              </p>
            </aside>
          )}

          {/* Text */}
          <div className="article-prose" style={{ fontSize: `${FONT_SIZES[fontStep]}px` }}>
            {blocks.map((block, i) => {
              if (block.type === 'heading') {
                return (
                  <h2 key={i} id={block.id} className="article-title">
                    {block.text}
                  </h2>
                );
              }
              if (block.type === 'quote') {
                return (
                  <blockquote key={i}>
                    <InlineText text={block.text} />
                  </blockquote>
                );
              }
              if (block.type === 'list') {
                return (
                  <ul key={i}>
                    {block.items.map((item, j) => (
                      <li key={j}>
                        <InlineText text={item} />
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.type === 'media') {
                const m = media.find((x) => x.id === block.mediaId);
                return m ? <React.Fragment key={i}>{renderMedia(m)}</React.Fragment> : null;
              }
              const isFirst = !firstParagraphDone;
              firstParagraphDone = true;
              return (
                <p key={i} className={isFirst && shownLang !== 'hi' ? 'drop-cap' : undefined}>
                  <InlineText text={block.text} />
                </p>
              );
            })}
          </div>

          {/* Photos and videos not placed in the text */}
          {unplaced.length > 0 && (
            <section className="mt-14">
              <h2 className="article-title mb-6 flex items-center gap-2 text-2xl font-bold text-slate-900">
                <Images className="h-6 w-6 text-amber-600" />
                {L('Photos & videos', 'Фото и видео', 'फ़ोटो और वीडियो')}
              </h2>
              <div className={`grid gap-6 ${unplaced.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {unplaced.map((m) => renderMedia(m, unplaced.length > 1))}
              </div>
            </section>
          )}

          {/* Tags */}
          {article.tags.length > 0 && (
            <div className="mt-12 flex flex-wrap gap-2">
              {article.tags.map((tag) => (
                <span key={tag} className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Author */}
          <div className="mt-10 flex items-center gap-4 rounded-3xl bg-slate-950 p-6 text-white">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-lg font-bold">
              {(article.author || 'S').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </span>
            <div>
              <div className="text-xs uppercase tracking-widest text-amber-300">{L('Written by', 'Автор', 'लेखक')}</div>
              <div className="text-lg font-semibold">{article.author}</div>
              <div className="text-sm text-slate-400">Soul of Russia and India</div>
            </div>
          </div>

          {/* Newer / older */}
          {(newer || older) && (
            <nav className="mt-10 grid gap-4 sm:grid-cols-2" aria-label={L('More articles', 'Другие статьи', 'और लेख')}>
              {older ? (
                <button
                  onClick={() => onOpenArticle(older.id)}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-amber-400"
                >
                  <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <ArrowLeft className="h-3.5 w-3.5" /> {L('Previous', 'Предыдущая', 'पिछला')}
                  </span>
                  <span className="mt-1 block font-semibold text-slate-900 group-hover:text-amber-700">
                    {pickArticleText(older, 'title', currentLang).text}
                  </span>
                </button>
              ) : (
                <span />
              )}
              {newer && (
                <button
                  onClick={() => onOpenArticle(newer.id)}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 text-right hover:border-amber-400"
                >
                  <span className="flex items-center justify-end gap-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                    {L('Next', 'Следующая', 'अगला')} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                  <span className="mt-1 block font-semibold text-slate-900 group-hover:text-amber-700">
                    {pickArticleText(newer, 'title', currentLang).text}
                  </span>
                </button>
              )}
            </nav>
          )}
        </div>

        {/* Table of contents */}
        <aside className="hidden lg:block">
          {headings.length > 1 && (
            <div className="sticky top-28 rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-amber-700">
                <ListTree className="h-4 w-4" /> {L('Contents', 'Содержание', 'विषय-सूची')}
              </div>
              <ol className="space-y-1.5 text-sm">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a
                      href={`#${h.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className={`block border-l-2 pl-3 leading-snug transition-colors ${
                        activeHeading === h.id ? 'border-amber-500 font-semibold text-amber-800' : 'border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </aside>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
          <h2 className="article-title mb-6 text-2xl font-bold text-slate-900">{L('Keep reading', 'Читать дальше', 'और पढ़ें')}</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {related.map((a) => (
              <button
                key={a.id}
                onClick={() => onOpenArticle(a.id)}
                className="card-3d group overflow-hidden rounded-3xl border border-white/90 bg-white text-left shadow-[0_12px_40px_-20px_rgba(15,23,42,0.4)]"
              >
                <div className="aspect-[16/10] overflow-hidden bg-slate-200">
                  <ArticleImage src={a.image} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
                <div className="p-5">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-700">{pickArticleText(a, 'category', currentLang).text}</div>
                  <div className="article-title mt-1 font-semibold text-lg leading-snug text-slate-900 line-clamp-2">
                    {pickArticleText(a, 'title', currentLang).text}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {lightboxIndex !== null && (
        <ArticleLightbox
          photos={photos}
          index={lightboxIndex}
          lang={shownLang}
          onChange={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </article>
  );
};
