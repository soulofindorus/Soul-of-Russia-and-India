import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Language, Region, SoulStoryEpisode, Opportunity } from '../types';
import { translations } from '../i18n/translations';
import { HomeGlobe } from './HomeGlobe';
import { initialArticlesData } from '../data/articlesData';
import { readSyncCache } from '../utils/persistentStore';
import { navigateToPath } from '../utils/routes';
import type { ArticleItem } from '../types';
import sarikaImg from '../assets/images/regenerated_image_1790026251186.jpg';
import ritikImg from '../assets/images/regenerated_image_1790028450398.jpg';
import {
  Compass,
  BookOpen,
  GraduationCap,
  Play,
  ArrowRight,
  Quote,
  Flame,
  Award,
  Youtube,
  Send,
  Calendar,
  Newspaper,
  Sparkles,
  MapPin,
  Instagram,
} from 'lucide-react';

interface HeroSectionProps {
  currentLang: Language;
  regions: Region[];
  soulStories: SoulStoryEpisode[];
  opportunities: Opportunity[];
  onNavigate: (section: string) => void;
  onPlayFeaturedVideo: () => void;
  onPlayVideo: (episode: SoulStoryEpisode) => void;
  onSelectRegion: (regionId: string) => void;
}

// ---- Rotating "today's bridge" content (changes every day) -------------------

// Russian and Hindi/Sanskrit words that share an Indo-European root
const SHARED_WORDS = [
  { ru: 'Огонь', ruLatin: 'ogon', hi: 'अग्नि', hiLatin: 'agni', en: 'fire' },
  { ru: 'Мать', ruLatin: 'mat', hi: 'माता', hiLatin: 'mātā', en: 'mother' },
  { ru: 'Брат', ruLatin: 'brat', hi: 'भ्राता', hiLatin: 'bhrātā', en: 'brother' },
  { ru: 'Новый', ruLatin: 'novyy', hi: 'नव', hiLatin: 'nava', en: 'new' },
  { ru: 'Два', ruLatin: 'dva', hi: 'द्वि', hiLatin: 'dvi', en: 'two' },
  { ru: 'Сто', ruLatin: 'sto', hi: 'शत', hiLatin: 'śata', en: 'hundred' },
  { ru: 'Вдова', ruLatin: 'vdova', hi: 'विधवा', hiLatin: 'vidhavā', en: 'widow' },
];

const WISDOM = [
  { text: 'Truth is one; the wise call it by many names.', source: 'Rigveda 1.164.46' },
  { text: 'The whole world is one family.', source: 'Maha Upanishad 6.71 (Vasudhaiva Kutumbakam)' },
];

function dayNumber(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
}

// ---- Small pieces -------------------------------------------------------------

/** A number that counts up once it scrolls into view. */
const CountUp: React.FC<{ to: number; suffix?: string }> = ({ to, suffix = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      setValue(to);
      return;
    }
    let frame = 0;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / 1400);
        setValue(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [to]);

  return (
    <span ref={ref}>
      {value.toLocaleString('en-US')}
      {suffix}
    </span>
  );
};

const SectionHeading: React.FC<{ eyebrow: string; title: string; text?: string }> = ({ eyebrow, title, text }) => (
  <div data-reveal className="mx-auto max-w-3xl text-center space-y-3">
    <div className="readable-pill inline-flex items-center gap-2 px-4 py-1 text-xs font-bold uppercase tracking-widest text-amber-800">
      <Sparkles className="h-3.5 w-3.5" />
      {eyebrow}
    </div>
    <h2 className="font-cinzel text-3xl sm:text-4xl font-bold text-slate-900">{title}</h2>
    {text && <p className="text-base sm:text-lg text-slate-700 leading-relaxed">{text}</p>}
  </div>
);

// ---- Page ---------------------------------------------------------------------

export const HeroSection: React.FC<HeroSectionProps> = ({
  currentLang,
  regions,
  soulStories,
  opportunities,
  onNavigate,
  onPlayFeaturedVideo,
  onPlayVideo,
  onSelectRegion,
}) => {
  const t = translations[currentLang];
  const L = (en: string, ru: string, hi: string) => (currentLang === 'ru' ? ru : currentLang === 'hi' ? hi : en);

  const day = dayNumber();
  const word = SHARED_WORDS[day % SHARED_WORDS.length];
  const wisdom = WISDOM[day % WISDOM.length];

  const russianCount = regions.filter((r) => r.country === 'Russia').length;
  const indianCount = regions.filter((r) => r.country === 'India').length;

  const latestEpisode = soulStories[0];
  const latestArticle = useMemo(() => {
    const saved = readSyncCache<ArticleItem[]>('sri_custom_articles');
    const list = Array.isArray(saved) && saved.length > 0 ? saved : initialArticlesData;
    return [...list].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  }, []);
  const nextOpportunity = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return opportunities
      .filter((o) => /^\d{4}-\d{2}-\d{2}/.test(o.deadline || '') && new Date(`${o.deadline.slice(0, 10)}T23:59:59`) >= today)
      .sort((a, b) => (a.deadline < b.deadline ? -1 : 1))[0];
  }, [opportunities]);

  const articleTitle = latestArticle
    ? currentLang === 'ru'
      ? latestArticle.titleRu || latestArticle.title
      : currentLang === 'hi'
      ? latestArticle.titleHi || latestArticle.title
      : latestArticle.title
    : '';
  const episodeTitle = latestEpisode
    ? currentLang === 'ru'
      ? latestEpisode.titleRu || latestEpisode.title
      : currentLang === 'hi'
      ? latestEpisode.titleHi || latestEpisode.title
      : latestEpisode.title
    : '';

  const focusNewsletter = () => {
    const input = document.querySelector<HTMLInputElement>('footer input[type="email"]');
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => input.focus({ preventScroll: true }), 500);
    }
  };

  const paths = [
    {
      id: 'language',
      image: '/cultural_images/samovar.jpg',
      icon: BookOpen,
      title: L('Learn Russian', 'Учить русский', 'रूसी सीखें'),
      text: L(
        'Free lessons from the Cyrillic alphabet to B2, with explanations in English and Hindi.',
        'Бесплатные уроки от алфавита до B2 с объяснениями на английском и хинди.',
        'वर्णमाला से B2 तक निःशुल्क पाठ, अंग्रेज़ी और हिंदी में व्याख्या के साथ।'
      ),
      cta: L('Start learning', 'Начать учиться', 'सीखना शुरू करें'),
      accent: 'text-amber-700',
    },
    {
      id: 'heritage',
      image: '/cultural_images/novgorod_kremlin.jpg',
      icon: MapPin,
      title: L('Explore heritage', 'Наследие', 'विरासत देखें'),
      text: L(
        `${russianCount} Russian regions and ${indianCount} Indian states: monuments, traditions and archaeology.`,
        `${russianCount} регионов России и ${indianCount} штатов Индии: памятники, традиции и археология.`,
        `रूस के ${russianCount} क्षेत्र और भारत के ${indianCount} राज्य: स्मारक, परंपराएँ और पुरातत्व।`
      ),
      cta: L('Open the atlas', 'Открыть атлас', 'एटलस खोलें'),
      accent: 'text-blue-700',
    },
    {
      id: 'opportunities',
      image: '/cultural_images/holi_fest.jpg',
      icon: GraduationCap,
      title: L('Opportunities', 'Возможности', 'अवसर'),
      text: L(
        'Scholarships, contests and exchange programmes for students of Russia and India.',
        'Стипендии, конкурсы и программы обмена для студентов России и Индии.',
        'रूस और भारत के छात्रों के लिए छात्रवृत्तियाँ, प्रतियोगिताएँ और विनिमय कार्यक्रम।'
      ),
      cta: L('See what is open', 'Смотреть', 'खुले अवसर देखें'),
      accent: 'text-emerald-700',
    },
  ];

  return (
    <div className="relative w-full overflow-hidden flex flex-col items-center">
      {/* ================= 1. HERO ================= */}
      <section className="mx-auto w-full max-w-7xl px-3 pt-14 sm:pt-20 lg:pt-24 pb-10 sm:px-6 lg:px-8 text-center space-y-6 sm:space-y-8 flex flex-col items-center">
        <div className="inline-flex max-w-[95vw] flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-full border border-amber-500/40 bg-white/70 px-3.5 py-1.5 sm:px-5 sm:py-2 text-xs shadow-[0_4px_20px_rgba(212,175,55,0.18)] backdrop-blur-md">
          <span className="flex items-center gap-1 font-bold text-blue-900">
            <span>🇷🇺</span>
            <span>Россия</span>
          </span>
          <span className="text-amber-600">✦</span>
          <span className="font-cinzel font-bold tracking-wider text-amber-800 uppercase">Cultural Bridge • Мост Культур</span>
          <span className="text-amber-600">✦</span>
          <span className="flex items-center gap-1 font-bold text-orange-800">
            <span>🇮🇳</span>
            <span>भारत</span>
          </span>
        </div>

        <div className="mx-auto flex justify-center">
          <div className="emblem-float group relative flex h-24 w-24 sm:h-36 sm:w-36 items-center justify-center rounded-full border-2 border-amber-500 p-1 shadow-[0_0_35px_rgba(212,175,55,0.35)] backdrop-blur-md transition-transform duration-500 hover:scale-105 bg-white/80">
            <span className="emblem-ring" aria-hidden="true" />
            <img src="/emblem.jpg" alt="Soul of Russia and India Emblem" className="h-full w-full rounded-full object-cover" />
          </div>
        </div>

        <div className="space-y-3 max-w-4xl mx-auto w-full">
          <h1 className="font-cinzel text-2xl xs:text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-wide sm:tracking-wider title-3d-hero break-words">
            {t.hero.title}
          </h1>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-6 text-base xs:text-lg sm:text-2xl font-serif-culture font-semibold text-center">
            <span className="tracking-wide text-blue-900 font-bold">Душа России и Индии</span>
            <span className="hidden sm:inline text-amber-600 font-bold">•</span>
            <span className="font-devanagari tracking-wide text-orange-800 font-bold">भारत और रूस की आत्मा</span>
          </div>
          <p className="readable-pill mx-auto inline-block max-w-2xl text-sm sm:text-lg text-slate-900 leading-relaxed font-serif-culture italic mt-2 px-5 py-1.5 font-semibold">
            “{t.hero.subtitle}”
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-1 w-full">
          <button
            onClick={() => onNavigate('language')}
            className="group flex items-center gap-2.5 rounded-full bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 px-8 py-3.5 text-sm font-bold text-slate-950 shadow-[0_4px_25px_rgba(212,175,55,0.35)] transition-all hover:scale-105 hover:shadow-[0_6px_35px_rgba(212,175,55,0.45)] cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            <span>{L('Start learning Russian', 'Начать учить русский', 'रूसी सीखना शुरू करें')}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
          <button
            onClick={() => onNavigate('heritage')}
            className="group flex items-center gap-2.5 rounded-full border border-slate-300/80 bg-white/85 px-8 py-3.5 text-sm font-bold text-slate-800 shadow-sm backdrop-blur-md transition-all hover:border-amber-500 hover:bg-white hover:text-amber-700 cursor-pointer"
          >
            <Compass className="h-4 w-4 text-amber-600 transition-transform group-hover:rotate-45" />
            <span>{t.hero.exploreBtn}</span>
          </button>
          <button
            onClick={onPlayFeaturedVideo}
            className="group flex items-center gap-2.5 rounded-full px-4 py-3.5 text-sm font-bold text-slate-800 hover:text-amber-700 cursor-pointer"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-slate-950 shadow">
              <Play className="h-3 w-3 fill-slate-950 ml-0.5" />
            </span>
            <span>{t.hero.watchVideoBtn}</span>
          </button>
        </div>

        {/* Trust strip: award and reach */}
        <div data-reveal className="w-full max-w-4xl pt-4">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3 rounded-3xl border border-amber-400/40 bg-white/85 p-3 sm:p-4 shadow-[0_10px_40px_-20px_rgba(146,64,14,0.45)] backdrop-blur-md">
            <button
              onClick={() => onNavigate('achievements')}
              className="col-span-3 sm:col-span-1 flex items-center justify-center sm:justify-start gap-3 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-50 px-4 py-3 text-left border border-amber-300/60 hover:border-amber-500 transition-colors cursor-pointer"
            >
              <Award className="h-8 w-8 shrink-0 text-amber-600" />
              <span>
                <span className="block text-xs font-bold uppercase tracking-wider text-amber-800">
                  {L('International award', 'Международная премия', 'अंतरराष्ट्रीय पुरस्कार')}
                </span>
                <span className="block font-cinzel text-base font-bold text-amber-900">
                  {L('Eurasia Prize 2026', 'Премия «Евразия» 2026', 'यूरेशिया पुरस्कार 2026')}
                </span>
              </span>
            </button>
            <div className="flex flex-col items-center justify-center rounded-2xl px-2 py-2">
              <span className="font-cinzel text-xl sm:text-3xl font-bold text-slate-900">
                <CountUp to={1500} suffix="+" />
              </span>
              <span className="text-xs font-semibold text-slate-600">{L('YouTube subscribers', 'подписчиков YouTube', 'YouTube सब्सक्राइबर')}</span>
            </div>
            <div className="flex flex-col items-center justify-center rounded-2xl px-2 py-2">
              <span className="font-cinzel text-xl sm:text-3xl font-bold text-slate-900">
                <CountUp to={147300} suffix="+" />
              </span>
              <span className="text-xs font-semibold text-slate-600">{L('video views', 'просмотров', 'वीडियो व्यूज़')}</span>
            </div>
            <div className="flex flex-col items-center justify-center rounded-2xl px-2 py-2">
              <span className="font-cinzel text-xl sm:text-3xl font-bold text-slate-900">
                <CountUp to={3} />
              </span>
              <span className="text-xs font-semibold text-slate-600">{L('languages: EN · RU · HI', 'языка: EN · RU · HI', 'भाषाएँ: EN · RU · HI')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 2. CHOOSE YOUR PATH ================= */}
      <section className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <SectionHeading
          eyebrow={L('Choose your path', 'Выберите путь', 'अपना रास्ता चुनें')}
          title={L('Where would you like to begin?', 'С чего начнём?', 'आप कहाँ से शुरू करना चाहेंगे?')}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {paths.map((p) => {
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                onClick={() => onNavigate(p.id)}
                className="card-3d group flex flex-col overflow-hidden rounded-3xl border border-white/90 bg-white/90 text-left shadow-[0_12px_40px_-18px_rgba(15,23,42,0.35)] cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <img
                    loading="lazy"
                    decoding="async"
                    src={p.image}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 shadow">
                      <Icon className={`h-5 w-5 ${p.accent}`} />
                    </span>
                    <h3 className="font-cinzel text-2xl font-bold text-white drop-shadow">{p.title}</h3>
                  </div>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                  <p className="text-base text-slate-700 leading-relaxed">{p.text}</p>
                  <span className={`flex items-center gap-1.5 text-sm font-bold ${p.accent}`}>
                    {p.cta}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= 3. GLOBE ================= */}
      <section className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="night-sky relative grid grid-cols-1 lg:grid-cols-2 items-center gap-10 overflow-hidden rounded-[2rem] p-6 sm:p-10 shadow-[0_30px_80px_-35px_rgba(6,16,38,0.9)] ring-1 ring-amber-400/20">
          <div data-reveal className="relative z-10 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-white/5 px-4 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              {L('Two civilisations, one bridge', 'Две цивилизации, один мост', 'दो सभ्यताएँ, एक सेतु')}
            </div>
            <h2 className="globe-title font-cinzel text-3xl sm:text-4xl font-bold text-white">
              {L('From Moscow to New Delhi', 'От Москвы до Нью-Дели', 'मॉस्को से नई दिल्ली तक')}
            </h2>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              {L(
                'Spin the globe and tap any dot to open a region: its capital, heritage sites, traditions and photos.',
                'Вращайте глобус и нажмите на точку, чтобы открыть регион: столицу, памятники, традиции и фотографии.',
                'ग्लोब घुमाएँ और किसी बिंदु पर टैप करके क्षेत्र खोलें: उसकी राजधानी, विरासत स्थल, परंपराएँ और तस्वीरें।'
              )}
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-blue-400/10 border border-blue-400/30 p-3 text-center">
                <div className="font-cinzel text-2xl font-bold text-blue-200">{russianCount}</div>
                <div className="text-xs font-semibold text-blue-300">{L('Russian regions', 'регионов России', 'रूसी क्षेत्र')}</div>
              </div>
              <div className="rounded-2xl bg-orange-400/10 border border-orange-400/30 p-3 text-center">
                <div className="font-cinzel text-2xl font-bold text-orange-200">{indianCount}</div>
                <div className="text-xs font-semibold text-orange-300">{L('Indian states & UTs', 'штатов Индии', 'भारतीय राज्य')}</div>
              </div>
              <div className="rounded-2xl bg-amber-400/10 border border-amber-400/30 p-3 text-center">
                <div className="font-cinzel text-2xl font-bold text-amber-200">4,343</div>
                <div className="text-xs font-semibold text-amber-300">{L('km apart', 'км между столицами', 'किमी दूरी')}</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center lg:justify-start gap-3">
              <button
                onClick={() => onNavigate('heritage')}
                className="flex items-center gap-2 rounded-full bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                {L('Open the full atlas', 'Открыть полный атлас', 'पूरा एटलस खोलें')}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigate('archaeology')}
                className="flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-bold text-white hover:border-amber-400 hover:text-amber-300 cursor-pointer"
              >
                {L('Ancient sites', 'Древние памятники', 'प्राचीन स्थल')}
              </button>
            </div>
          </div>
          <div className="relative z-10">
          <HomeGlobe
            regions={regions}
            onSelectRegion={onSelectRegion}
            fallbackLabel={L(`${regions.length} regions mapped`, `${regions.length} регионов на карте`, `${regions.length} क्षेत्र मानचित्र पर`)}
          />
          </div>
        </div>
      </section>

      {/* ================= 4. TODAY'S BRIDGE ================= */}
      <section className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <SectionHeading
          eyebrow={L("Today's bridge", 'Мост дня', 'आज का सेतु')}
          title={L('A little of both worlds, every day', 'Каждый день — немного двух миров', 'हर दिन दोनों दुनियाओं की एक झलक')}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <button
            onClick={() => onNavigate('language')}
            className="card-3d rounded-3xl border border-blue-200/80 bg-white/90 p-6 space-y-4 text-left shadow-[0_12px_40px_-20px_rgba(30,64,175,0.45)] cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700">
              <Sparkles className="h-4 w-4" />
              {L('Shared word', 'Общее слово', 'साझा शब्द')}
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-cinzel text-3xl font-bold text-blue-900">{word.ru}</span>
              <span className="text-amber-500 text-xl">⇄</span>
              <span className="font-devanagari text-3xl font-bold text-orange-800">{word.hi}</span>
            </div>
            <p className="text-sm text-slate-600">
              {word.ruLatin} · {word.hiLatin} — “{word.en}”
            </p>
            <p className="text-sm text-slate-700 leading-relaxed">
              {L(
                'Russian and Sanskrit share ancient Indo-European roots.',
                'У русского языка и санскрита общие индоевропейские корни.',
                'रूसी और संस्कृत की जड़ें एक ही प्राचीन भारोपीय परिवार में हैं।'
              )}
            </p>
          </button>

          <div className="card-3d rounded-3xl border border-amber-200/80 bg-white/90 p-6 space-y-4 shadow-[0_12px_40px_-20px_rgba(146,64,14,0.45)]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700">
              <Quote className="h-4 w-4" />
              {L('Shared wisdom', 'Общая мудрость', 'साझा ज्ञान')}
            </div>
            <p className="font-serif-culture text-xl italic text-slate-900 leading-snug">“{wisdom.text}”</p>
            <p className="text-sm font-bold text-amber-800">— {wisdom.source}</p>
          </div>

          <button
            onClick={() => onNavigate('connections')}
            className="card-3d group overflow-hidden rounded-3xl border border-orange-200/80 bg-white/90 text-left shadow-[0_12px_40px_-20px_rgba(194,65,12,0.45)] cursor-pointer"
          >
            <div className="relative h-32 w-full overflow-hidden">
              <img loading="lazy" decoding="async" src="/cultural_images/maslenitsa_fest.jpg" alt="" className="h-full w-1/2 float-left object-cover" />
              <img loading="lazy" decoding="async" src="/cultural_images/holi_fest.jpg" alt="" className="h-full w-1/2 float-left object-cover" />
            </div>
            <div className="p-6 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-700">
                <Flame className="h-4 w-4" />
                {L('Festival bridge', 'Мост праздников', 'त्योहारों का सेतु')}
              </div>
              <h3 className="font-cinzel text-xl font-bold text-slate-900">Maslenitsa × Holi</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {L(
                  'Two spring festivals: round golden blini for the sun, and bright gulal colours.',
                  'Два весенних праздника: золотые блины как солнце и яркие краски гулал.',
                  'वसंत के दो त्योहार: सूरज जैसे सुनहरे ब्लिनी और गुलाल के चमकीले रंग।'
                )}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* ================= 5. WHAT'S NEW ================= */}
      <section className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <SectionHeading
          eyebrow={L("What's new", 'Новое', 'नया क्या है')}
          title={L('Fresh from the bridge', 'Свежее на сайте', 'सेतु से ताज़ा')}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {latestEpisode && (
            <button
              onClick={() => onPlayVideo(latestEpisode)}
              className="card-3d group overflow-hidden rounded-3xl border border-white/90 bg-white/90 text-left shadow-[0_12px_40px_-20px_rgba(15,23,42,0.4)] cursor-pointer"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                <img loading="lazy" decoding="async" src={latestEpisode.thumbnail} alt="" className="h-full w-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/95 shadow-lg transition-transform group-hover:scale-110">
                    <Play className="h-6 w-6 fill-slate-950 text-slate-950 ml-1" />
                  </span>
                </span>
                <span className="absolute top-3 left-3 rounded-full bg-slate-950/70 px-3 py-1 text-xs font-bold text-white">
                  {L('Video series', 'Видеосерия', 'वीडियो श्रृंखला')} · EP {String(latestEpisode.episodeNumber).padStart(2, '0')}
                </span>
              </div>
              <div className="p-5 space-y-1">
                <h3 className="font-semibold text-lg text-slate-900 leading-snug">{episodeTitle}</h3>
                <p className="text-sm text-slate-600">{latestEpisode.location}</p>
              </div>
            </button>
          )}

          {latestArticle && (
            <button
              onClick={() => navigateToPath(`/articles/${encodeURIComponent(latestArticle.id)}`)}
              className="card-3d group overflow-hidden rounded-3xl border border-white/90 bg-white/90 text-left shadow-[0_12px_40px_-20px_rgba(15,23,42,0.4)] cursor-pointer"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-slate-200">
                {latestArticle.image && (
                  <img loading="lazy" decoding="async" src={latestArticle.image} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                )}
                <span className="absolute top-3 left-3 flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-800">
                  <Newspaper className="h-3.5 w-3.5" /> {L('Latest article', 'Новая статья', 'नया लेख')}
                </span>
              </div>
              <div className="p-5 space-y-1">
                <h3 className="font-semibold text-lg text-slate-900 leading-snug line-clamp-2">{articleTitle}</h3>
                <p className="text-sm text-slate-600">
                  {latestArticle.author} · {latestArticle.readTime}
                </p>
              </div>
            </button>
          )}

          <button
            onClick={() => onNavigate('opportunities')}
            className="card-3d flex flex-col justify-between rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-6 text-left shadow-[0_12px_40px_-20px_rgba(4,120,87,0.45)] cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <Calendar className="h-4 w-4" />
                {L('Next deadline', 'Ближайший дедлайн', 'अगली अंतिम तिथि')}
              </div>
              {nextOpportunity ? (
                <>
                  <h3 className="font-semibold text-lg text-slate-900 leading-snug">
                    {currentLang === 'ru' ? nextOpportunity.titleRu || nextOpportunity.title : nextOpportunity.title}
                  </h3>
                  <p className="text-sm font-bold text-emerald-800">
                    {L('Apply by', 'Подать до', 'आवेदन की अंतिम तिथि')} {nextOpportunity.deadline.slice(0, 10)}
                  </p>
                </>
              ) : (
                <>
                  <h3 className="font-semibold text-lg text-slate-900 leading-snug">
                    {L('New opportunities are on the way', 'Скоро новые возможности', 'नए अवसर जल्द आ रहे हैं')}
                  </h3>
                  <p className="text-sm text-slate-600">
                    {L('Subscribe below to hear first.', 'Подпишитесь ниже, чтобы узнать первыми.', 'सबसे पहले जानने के लिए नीचे सब्सक्राइब करें।')}
                  </p>
                </>
              )}
            </div>
            <span className="mt-4 flex items-center gap-1.5 text-sm font-bold text-emerald-700">
              {L('All opportunities', 'Все возможности', 'सभी अवसर')}
              <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </div>
      </section>

      {/* ================= 6. FOUNDERS ================= */}
      <section className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div data-reveal className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-10 items-center rounded-[2rem] bg-slate-950 p-6 sm:p-10 text-white shadow-[0_30px_80px_-35px_rgba(15,23,42,0.8)]">
          <div className="space-y-5 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 px-4 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
              <Award className="h-3.5 w-3.5" />
              {L('The people behind the bridge', 'Люди, которые строят мост', 'इस सेतु के पीछे के लोग')}
            </div>
            <h2 className="font-cinzel text-3xl sm:text-4xl font-bold text-white">
              {L('Made by two JNU students', 'Создано двумя студентами JNU', 'JNU के दो छात्रों द्वारा')}
            </h2>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              {L(
                'Sarika Kumari and Ritik Kumar Singh study Russian at Jawaharlal Nehru University in New Delhi. They built this site so Indian students can meet Russia as a living culture, not only as a partner country.',
                'Сарика Кумари и Ритик Кумар Сингх изучают русский язык в Университете имени Джавахарлала Неру в Нью-Дели. Они создали этот сайт, чтобы индийские студенты узнали Россию как живую культуру.',
                'सारिका कुमारी और ऋतिक कुमार सिंह नई दिल्ली के जवाहरलाल नेहरू विश्वविद्यालय में रूसी पढ़ते हैं। उन्होंने यह साइट इसलिए बनाई ताकि भारतीय छात्र रूस को एक जीवंत संस्कृति के रूप में जानें।'
              )}
            </p>
            <button
              onClick={() => onNavigate('about')}
              className="inline-flex items-center gap-2 rounded-full bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              {L('Our story', 'Наша история', 'हमारी कहानी')}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-5">
            {[
              { img: sarikaImg, name: 'Sarika Kumari', role: L('Head of project · Russian teacher', 'Руководитель проекта · преподаватель', 'परियोजना प्रमुख · रूसी शिक्षिका') },
              { img: ritikImg, name: 'Ritik Kumar Singh', role: L('Project manager', 'Менеджер проекта', 'परियोजना प्रबंधक') },
            ].map((person) => (
              <div key={person.name} className="text-center space-y-3">
                <div className="relative mx-auto aspect-square w-full max-w-[200px] rounded-full p-1.5 bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600">
                  <img loading="lazy" decoding="async" src={person.img} alt={person.name} className="h-full w-full rounded-full object-cover border-4 border-slate-950" />
                </div>
                <div>
                  <div className="font-cinzel text-lg font-bold text-white">{person.name}</div>
                  <div className="text-sm text-slate-400">{person.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 7. COMMUNITY ================= */}
      <section className="mx-auto w-full max-w-5xl px-3 sm:px-6 lg:px-8 pt-6 pb-16 sm:pb-20">
        <div data-reveal className="rounded-[2rem] border border-amber-400/40 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-6 sm:p-10 text-center space-y-5 shadow-[0_20px_60px_-30px_rgba(146,64,14,0.5)]">
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-slate-900">
            {L('Join the community', 'Присоединяйтесь к нам', 'समुदाय से जुड़ें')}
          </h2>
          <p className="mx-auto max-w-2xl text-base text-slate-700 leading-relaxed">
            {L(
              'New lessons, videos and opportunities every month. Follow along on your favourite platform.',
              'Новые уроки, видео и возможности каждый месяц. Следите за нами на любимой платформе.',
              'हर महीने नए पाठ, वीडियो और अवसर। अपने पसंदीदा प्लेटफ़ॉर्म पर हमें फ़ॉलो करें।'
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href="https://youtube.com/@misssarika3046" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500">
              <Youtube className="h-4 w-4" /> YouTube
            </a>
            <a href="https://t.me/Sarikajnu34" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-400">
              <Send className="h-4 w-4" /> Telegram
            </a>
            <a href="https://vk.ru/sarikajnu" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-full bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-600">
              VK
            </a>
            <a href="https://www.instagram.com/not.sarika_" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-full bg-gradient-to-r from-fuchsia-600 to-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:opacity-90">
              <Instagram className="h-4 w-4" /> Instagram
            </a>
            <button onClick={focusNewsletter} className="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:border-amber-500 cursor-pointer">
              {L('Email updates', 'Рассылка', 'ईमेल अपडेट')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
