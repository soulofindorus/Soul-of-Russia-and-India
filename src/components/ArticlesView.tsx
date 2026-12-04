import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArticleItem, Language } from '../types';
import { initialArticlesData } from '../data/articlesData';
import { Search, PenTool, Edit3, Trash2, Clock, Calendar, Newspaper, Sparkles, ArrowRight, X } from 'lucide-react';
import { savePersistentItem, loadPersistentItem, readSyncCache, PORTAL_DATA_SYNCED_EVENT } from '../utils/persistentStore';
import { getRouteSegments, navigateToPath, ROUTE_CHANGED_EVENT } from '../utils/routes';
import { getSeoTitle } from '../data/seoData';
import {
  pickArticleText,
  articleLanguages,
  estimateReadMinutes,
  formatArticleDate,
} from '../utils/articleContent';
import { ArticleReader } from './articles/ArticleReader';
import { ArticleEditor } from './articles/ArticleEditor';
import { ArticleImage } from './articles/ArticleMediaFrame';

interface ArticlesViewProps {
  currentLang: Language;
  isAdmin?: boolean;
  onLanguageChange?: (lang: Language) => void;
}

const STORAGE_KEY = 'sri_custom_articles';

function articleIdFromUrl(): string | null {
  const parts = getRouteSegments();
  return parts[0] === 'articles' && parts[1] ? parts[1] : null;
}

export const ArticlesView: React.FC<ArticlesViewProps> = ({ currentLang, isAdmin = false, onLanguageChange }) => {
  const L = (en: string, ru: string, hi: string) => (currentLang === 'ru' ? ru : currentLang === 'hi' ? hi : en);

  const [articles, setArticles] = useState<ArticleItem[]>(() => {
    const cached = readSyncCache<ArticleItem[]>(STORAGE_KEY);
    return Array.isArray(cached) && cached.length > 0 ? cached : initialArticlesData;
  });

  useEffect(() => {
    const hydrate = () => {
      loadPersistentItem<ArticleItem[]>(STORAGE_KEY).then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) setArticles(saved);
      });
    };
    hydrate();
    window.addEventListener(PORTAL_DATA_SYNCED_EVENT, hydrate);
    return () => window.removeEventListener(PORTAL_DATA_SYNCED_EVENT, hydrate);
  }, []);

  const saveArticles = (next: ArticleItem[]) => {
    setArticles(next);
    void savePersistentItem(STORAGE_KEY, next);
  };

  // ---- Which article is open comes from the address: /articles/<id> ----
  const [openId, setOpenId] = useState<string | null>(() => articleIdFromUrl());
  useEffect(() => {
    const sync = () => setOpenId(articleIdFromUrl());
    window.addEventListener('popstate', sync);
    window.addEventListener(ROUTE_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(ROUTE_CHANGED_EVENT, sync);
    };
  }, []);

  const openArticle = useCallback((id: string) => {
    navigateToPath(`/articles/${encodeURIComponent(id)}`);
    setOpenId(id);
  }, []);
  const closeArticle = useCallback(() => {
    navigateToPath('/articles');
    setOpenId(null);
    window.scrollTo({ top: 0 });
  }, []);

  const activeArticle = openId ? articles.find((a) => a.id === openId) || null : null;

  useEffect(() => {
    // Runs after the app sets the section title, so the article's own title wins
    const timer = window.setTimeout(() => {
      document.title = activeArticle
        ? `${pickArticleText(activeArticle, 'title', currentLang).text} | Soul of Russia and India`
        : getSeoTitle('articles', currentLang);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeArticle, currentLang]);

  // ---- Editor and delete ----
  const [editor, setEditor] = useState<{ open: boolean; article: ArticleItem | null }>({ open: false, article: null });
  const [toDelete, setToDelete] = useState<ArticleItem | null>(null);

  const handleSave = (saved: ArticleItem) => {
    const exists = articles.some((a) => a.id === saved.id);
    let next = exists ? articles.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...articles];
    if (saved.isFeatured) next = next.map((a) => (a.id === saved.id ? a : { ...a, isFeatured: false }));
    saveArticles(next);
    setEditor({ open: false, article: null });
    openArticle(saved.id);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    saveArticles(articles.filter((a) => a.id !== toDelete.id));
    if (openId === toDelete.id) closeArticle();
    setToDelete(null);
  };

  // ---- List filters ----
  const [kind, setKind] = useState<'all' | 'article' | 'news'>('all');
  const [category, setCategory] = useState<string>('all');
  const [query, setQuery] = useState('');

  const sorted = useMemo(() => [...articles].sort((a, b) => (a.date < b.date ? 1 : -1)), [articles]);
  const featured = sorted.find((a) => a.isFeatured) || sorted[0];

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    articles.forEach((a) => {
      if (a.category && !map.has(a.category)) map.set(a.category, pickArticleText(a, 'category', currentLang).text || a.category);
    });
    return [...map.entries()];
  }, [articles, currentLang]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((a) => {
      if (kind !== 'all' && (a.kind || 'article') !== kind) return false;
      if (category !== 'all' && a.category !== category) return false;
      if (!q) return true;
      const hay = [a.title, a.titleRu, a.titleHi, a.excerpt, a.excerptRu, a.excerptHi, a.author, a.category, ...(a.tags || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sorted, kind, category, query]);

  const showFeatured = featured && kind === 'all' && category === 'all' && !query.trim();
  const gridItems = showFeatured ? filtered.filter((a) => a.id !== featured.id) : filtered;

  const LangChips: React.FC<{ article: ArticleItem; dark?: boolean }> = ({ article, dark }) => {
    const have = articleLanguages(article);
    return (
      <span className="inline-flex gap-1" aria-label={L('Languages', 'Языки', 'भाषाएँ')}>
        {(['en', 'ru', 'hi'] as Language[]).map((l) => (
          <span
            key={l}
            className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
              have.includes(l)
                ? dark
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-900 text-white'
                : dark
                ? 'bg-white/5 text-white/30'
                : 'bg-slate-100 text-slate-300'
            }`}
          >
            {l.toUpperCase()}
          </span>
        ))}
      </span>
    );
  };

  const AdminActions: React.FC<{ article: ArticleItem }> = ({ article }) =>
    isAdmin ? (
      <div className="absolute right-3 top-3 z-10 flex gap-1.5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setEditor({ open: true, article });
          }}
          className="rounded-full bg-white/95 p-2 text-slate-800 shadow hover:bg-amber-100"
          aria-label={L('Edit', 'Редактировать', 'संपादित करें')}
        >
          <Edit3 className="h-4 w-4" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setToDelete(article);
          }}
          className="rounded-full bg-white/95 p-2 text-red-600 shadow hover:bg-red-50"
          aria-label={L('Delete', 'Удалить', 'हटाएँ')}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    ) : null;

  // Cards are clickable blocks (not <button>) so the admin's edit/delete buttons can sit inside them
  const cardProps = (id: string) => ({
    role: 'link' as const,
    tabIndex: 0,
    onClick: () => openArticle(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openArticle(id);
      }
    },
  });

  const kindLabel = (a: ArticleItem) => (a.kind === 'news' ? L('News', 'Новости', 'समाचार') : L('Article', 'Статья', 'लेख'));

  return (
    <div className="relative w-full">
      {activeArticle ? (
        <ArticleReader
          article={activeArticle}
          allArticles={articles}
          currentLang={currentLang}
          isAdmin={isAdmin}
          onBack={closeArticle}
          onOpenArticle={openArticle}
          onLanguageChange={onLanguageChange}
          onEdit={(a) => setEditor({ open: true, article: a })}
          onDelete={(a) => setToDelete(a)}
        />
      ) : (
        <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-12 sm:px-6 lg:px-8">
          {openId && !activeArticle && (
            <div className="mb-8 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
              {L("That article couldn't be found. It may have been removed.", 'Статья не найдена. Возможно, она была удалена.', 'यह लेख नहीं मिला। हो सकता है इसे हटा दिया गया हो।')}
            </div>
          )}

          {/* Page header */}
          <header className="text-center space-y-4">
            <div className="readable-pill inline-flex items-center gap-2 px-4 py-1 text-xs font-bold uppercase tracking-widest text-amber-800">
              <Newspaper className="h-3.5 w-3.5" />
              {L('Stories from both worlds', 'Истории двух миров', 'दोनों दुनियाओं की कहानियाँ')}
            </div>
            <h1 className="font-cinzel text-4xl sm:text-5xl font-bold text-slate-900">{L('Articles & News', 'Статьи и новости', 'लेख और समाचार')}</h1>
            <p className="mx-auto max-w-2xl text-base sm:text-lg text-slate-700">
              {L(
                'Essays, research and news about Russia and India, in English, Russian and Hindi. Change the site language to read in yours.',
                'Эссе, исследования и новости о России и Индии на английском, русском и хинди. Смените язык сайта, чтобы читать на своём.',
                'रूस और भारत पर निबंध, शोध और समाचार, अंग्रेज़ी, रूसी और हिंदी में। अपनी भाषा में पढ़ने के लिए साइट की भाषा बदलें।'
              )}
            </p>
            {isAdmin && (
              <button
                onClick={() => setEditor({ open: true, article: null })}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-600 to-orange-500 px-6 py-3 text-sm font-bold text-white shadow-lg hover:from-amber-500"
              >
                <PenTool className="h-4 w-4" /> {L('Write an article', 'Написать статью', 'लेख लिखें')}
              </button>
            )}
          </header>

          {/* Featured */}
          {showFeatured && (
            <div
              {...cardProps(featured.id)}
              className="card-3d group relative mt-12 grid cursor-pointer w-full overflow-hidden rounded-[2rem] bg-slate-950 text-left shadow-[0_30px_80px_-35px_rgba(15,23,42,0.8)] lg:grid-cols-[1.3fr_1fr]"
            >
              <AdminActions article={featured} />
              <div className="relative aspect-[16/10] lg:aspect-auto lg:min-h-[420px] overflow-hidden">
                <ArticleImage src={featured.image} alt="" eager className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-slate-950/40" />
                <span className="absolute left-5 top-5 inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950">
                  <Sparkles className="h-3.5 w-3.5" /> {L('Featured', 'Главное', 'विशेष')}
                </span>
              </div>
              <div className="flex flex-col justify-center gap-4 p-6 sm:p-10 text-white">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  {kindLabel(featured)} · {pickArticleText(featured, 'category', currentLang).text}
                </div>
                <h2 className="article-title text-2xl sm:text-4xl font-bold leading-tight">{pickArticleText(featured, 'title', currentLang).text}</h2>
                <p className="article-reading text-base sm:text-lg text-slate-300 line-clamp-4">{pickArticleText(featured, 'excerpt', currentLang).text}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
                  <span>{featured.author}</span>
                  <span>{formatArticleDate(featured.date, currentLang)}</span>
                  <LangChips article={featured} dark />
                </div>
                <span className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-amber-300">
                  {L('Read the story', 'Читать', 'पूरा पढ़ें')} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="sticky top-16 sm:top-24 z-20 mt-12 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {([
                ['all', L('All', 'Все', 'सभी')],
                ['article', L('Articles', 'Статьи', 'लेख')],
                ['news', L('News', 'Новости', 'समाचार')],
              ] as const).map(([id, text]) => (
                <button
                  key={id}
                  onClick={() => setKind(id)}
                  className={`rounded-full px-4 py-1.5 text-sm font-bold ${kind === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  {text}
                </button>
              ))}
              <span className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700"
                aria-label={L('Category', 'Рубрика', 'श्रेणी')}
              >
                <option value="all">{L('All topics', 'Все темы', 'सभी विषय')}</option>
                {categories.map(([key, text]) => (
                  <option key={key} value={key}>
                    {text}
                  </option>
                ))}
              </select>
            </div>
            <label className="relative block lg:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={L('Search articles', 'Поиск по статьям', 'लेख खोजें')}
                className="w-full rounded-full border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm"
              />
              {query && (
                <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Clear">
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
          </div>

          {/* Grid */}
          {gridItems.length > 0 ? (
            <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {gridItems.map((a) => {
                const content = pickArticleText(a, 'content', currentLang).text;
                return (
                  <div
                    key={a.id}
                    {...cardProps(a.id)}
                    className="card-3d group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-white/90 bg-white text-left shadow-[0_14px_40px_-22px_rgba(15,23,42,0.45)]"
                  >
                    <AdminActions article={a} />
                    <div className="p-2 pb-0">
                      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-slate-200">
                        <ArticleImage src={a.image} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                        <span
                          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider ${
                            a.kind === 'news' ? 'bg-rose-600 text-white' : 'bg-white/95 text-slate-900'
                          }`}
                        >
                          {kindLabel(a)}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-700">{pickArticleText(a, 'category', currentLang).text}</div>
                      <h3 className="article-title text-xl font-bold leading-snug text-slate-900 group-hover:text-amber-800 line-clamp-3">
                        {pickArticleText(a, 'title', currentLang).text}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-600 line-clamp-3">{pickArticleText(a, 'excerpt', currentLang).text}</p>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" /> {formatArticleDate(a.date, currentLang)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" /> {estimateReadMinutes(content)} {L('min', 'мин', 'मिनट')}
                          </span>
                        </span>
                        <LangChips article={a} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-16 text-center text-slate-600">
              <p className="text-lg font-semibold">{L('Nothing matches that search', 'Ничего не найдено', 'कोई परिणाम नहीं मिला')}</p>
              <button
                onClick={() => {
                  setQuery('');
                  setKind('all');
                  setCategory('all');
                }}
                className="mt-3 text-sm font-bold text-amber-700 underline"
              >
                {L('Show everything', 'Показать всё', 'सब दिखाएँ')}
              </button>
            </div>
          )}
        </div>
      )}

      {editor.open && (
        <ArticleEditor
          article={editor.article}
          currentLang={currentLang}
          onCancel={() => setEditor({ open: false, article: null })}
          onSave={handleSave}
        />
      )}

      {toDelete && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">{L('Delete this article?', 'Удалить статью?', 'यह लेख हटाएँ?')}</h3>
            <p className="mt-2 text-sm text-slate-600">
              “{pickArticleText(toDelete, 'title', currentLang).text}”{' '}
              {L('will be removed for everyone, in all three languages.', 'будет удалена для всех, на всех трёх языках.', 'सभी के लिए, तीनों भाषाओं में हटा दिया जाएगा।')}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setToDelete(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
                {L('Cancel', 'Отмена', 'रद्द करें')}
              </button>
              <button onClick={confirmDelete} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-500">
                {L('Delete', 'Удалить', 'हटाएँ')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
