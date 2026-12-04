import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  X,
  Search,
  Compass,
  BookOpen,
  GraduationCap,
  Users,
  Sparkles,
  MapPin,
  Landmark,
  Flame,
  Newspaper,
  ChevronDown,
  Trophy,
} from 'lucide-react';
import { Language } from '../types';
import { translations } from '../i18n/translations';
import { LanguageSwitcher } from './LanguageSwitcher';

interface NavbarProps {
  currentLang: Language;
  onLanguageChange: (lang: Language) => void;
  activeSection: string;
  onNavigate: (section: string) => void;
  onOpenSearch: () => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentLang,
  onLanguageChange,
  activeSection,
  onNavigate,
  onOpenSearch,
  isAdmin = false,
  onOpenAdmin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const t = translations[currentLang];
  const L = (en: string, ru: string, hi: string) => (currentLang === 'ru' ? ru : currentLang === 'hi' ? hi : en);

  // Close menus on outside click and on Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  type NavItem = { id: string; label: string; icon: React.ComponentType<{ className?: string }>; desc: string };
  type NavGroup = { id: string; label: string; items: NavItem[] };

  const item = (id: string, label: string, icon: NavItem['icon'], desc: string): NavItem => ({ id, label, icon, desc });

  // Four menus instead of twelve buttons: Explore, Learn, Opportunities, About
  const navGroups: NavGroup[] = [
    {
      id: 'explore',
      label: L('Explore', 'Исследовать', 'खोजें'),
      items: [
        item('heritage', t.nav.heritage, MapPin, L('Regions of Russia and India on the map', 'Регионы России и Индии на карте', 'मानचित्र पर रूस और भारत के क्षेत्र')),
        item('archaeology', t.nav.archaeology, Landmark, L('Ancient sites, from Bhimbetka to Arkaim', 'Древние памятники от Бхимбетки до Аркаима', 'भीमबेटका से अरकाइम तक प्राचीन स्थल')),
        item('connections', t.nav.connections, Sparkles, L('Shared traditions and history', 'Общие традиции и история', 'साझा परंपराएँ और इतिहास')),
        item('victory', L('Memory of Victory', 'Память Победы', 'विजय की स्मृति'), Flame, L('Stories and memory of 1941–1945', 'Истории и память 1941–1945', '1941–1945 की कहानियाँ और स्मृति')),
      ],
    },
    {
      id: 'learn',
      label: L('Learn', 'Учиться', 'सीखें'),
      items: [
        item('language', L('Russian School', 'Школа русского языка', 'रूसी विद्यालय'), BookOpen, L('Lessons from the alphabet to B2', 'Уроки от алфавита до B2', 'वर्णमाला से B2 तक पाठ')),
        item('literature', t.nav.literature, BookOpen, L('Tolstoy, Pushkin, Tagore and more', 'Толстой, Пушкин, Тагор и другие', 'टॉलस्टॉय, पुश्किन, टैगोर और अन्य')),
        item('games', t.nav.games, Sparkles, L('Cultural quizzes and word games', 'Викторины и словесные игры', 'सांस्कृतिक प्रश्नोत्तरी और शब्द खेल')),
      ],
    },
    {
      id: 'articles',
      label: L('Articles & News', 'Статьи и новости', 'लेख और समाचार'),
      items: [
        item('articles', L('Articles & News', 'Статьи и новости', 'लेख और समाचार'), Newspaper, L('Stories, essays and news on Russia–India', 'Истории, эссе и новости о России и Индии', 'रूस–भारत पर कहानियाँ, लेख और समाचार')),
      ],
    },
    {
      id: 'opportunities',
      label: L('Opportunities', 'Возможности', 'अवसर'),
      items: [
        item('opportunities', t.nav.opportunities, GraduationCap, L('Scholarships, contests and fellowships', 'Стипендии, конкурсы и стажировки', 'छात्रवृत्ति, प्रतियोगिताएँ और फ़ेलोशिप')),
      ],
    },
    {
      id: 'about',
      label: L('About', 'О проекте', 'परिचय'),
      items: [
        item('about', t.nav.about, Users, L('Our team, mission and contact', 'Команда, миссия и контакты', 'टीम, उद्देश्य और संपर्क')),
        item('achievements', L('Achievements', 'Достижения', 'उपलब्धियाँ'), Trophy, L('Awards, including the Eurasia Prize 2026', 'Награды, включая премию «Евразия» 2026', 'यूरेशिया पुरस्कार 2026 सहित पुरस्कार')),
      ],
    },
  ];

  const handleNavClick = (id: string) => {
    onNavigate(id);
    setMobileMenuOpen(false);
    setOpenGroup(null);
  };

  const groupIsActive = (group: NavGroup) => group.items.some((i) => i.id === activeSection);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-amber-500/20 bg-white/90 backdrop-blur-md transition-all shadow-[0_4px_25px_rgba(0,0,0,0.04)]">
      {/* Container:
          On mobile (<1024px): clean flex layout with logo on left, actions on right.
          On desktop & tablets (>=1024px): 3-column CSS Grid.
          Separate grid cells GUARANTEE that nav bar can NEVER physically overlap the logo or search button!
      */}
      <div className="mx-auto flex lg:grid lg:grid-cols-[auto_1fr_auto] xl:grid-cols-[1fr_auto_1fr] h-14 sm:h-20 w-full max-w-7xl items-center justify-between px-2.5 sm:px-6 lg:px-8 gap-1.5 sm:gap-4">
        {/* Left Column: Brand Logo aligned with page left boundary */}
        <div className="flex items-center min-w-0 flex-1 lg:flex-initial lg:shrink-0 justify-start z-10">
          <button
            onClick={() => handleNavClick('home')}
            className="group flex items-center gap-2 sm:gap-3 text-left focus:outline-none min-w-0 max-w-full cursor-pointer select-none"
            title="Soul of Russia & India - Home"
          >
            <div className="relative flex h-8 w-8 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-500 shadow-[0_0_15px_rgba(212,175,55,0.3)] transition-transform group-hover:scale-105 bg-white">
              <img
                src="/emblem.jpg"
                alt="Soul of Russia and India Emblem"
                className="h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span className="absolute inset-0 flex items-center justify-center font-bold text-amber-700 opacity-0 group-hover:opacity-100 transition-opacity bg-white/70 text-xs">
                SRI
              </span>
            </div>

            <div className="flex flex-col min-w-0">
              <div className="font-cinzel text-xs sm:text-sm md:text-base lg:text-[17px] font-bold tracking-tight xs:tracking-normal sm:tracking-wider text-slate-900 group-hover:text-amber-700 transition-colors truncate whitespace-nowrap leading-tight">
                SOUL OF RUSSIA & INDIA
              </div>
              {/* Single-line bilingual subtitle (strict whitespace-nowrap, visible on xl+ displays) */}
              <div className="hidden xl:flex items-center gap-1.5 text-xs xl:text-xs text-amber-800/90 font-serif-culture font-semibold whitespace-nowrap leading-tight mt-0.5">
                <span className="text-blue-900 font-bold whitespace-nowrap">Душа России и Индии</span>
                <span className="text-amber-600 font-bold">•</span>
                <span className="font-devanagari text-orange-800 font-bold whitespace-nowrap">भारत और रूस की आत्मा</span>
              </div>
            </div>
          </button>
        </div>

        {/* Center Column: four grouped menus */}
        <nav ref={navRef} aria-label={L('Main', 'Главное меню', 'मुख्य मेनू')} className="hidden lg:flex items-center justify-center px-1">
          <div className="flex items-center gap-1 rounded-full p-1 border border-amber-500/25 bg-amber-50/70 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]">
            {navGroups.map((group) => {
              const active = groupIsActive(group);
              const pillClass = `flex items-center gap-1 px-2.5 xl:px-4 py-1.5 text-sm font-semibold transition-all duration-200 rounded-full whitespace-nowrap cursor-pointer select-none ${
                active
                  ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-slate-950 font-bold shadow-md shadow-amber-500/25'
                  : 'text-slate-700 hover:text-amber-900 hover:bg-white/80'
              }`;

              // A group with a single page is a plain link
              if (group.items.length === 1) {
                return (
                  <button
                    key={group.id}
                    onClick={() => handleNavClick(group.items[0].id)}
                    className={pillClass}
                    aria-current={active ? 'page' : undefined}
                  >
                    {group.label}
                  </button>
                );
              }

              const isOpen = openGroup === group.id;
              return (
                <div
                  key={group.id}
                  className="relative"
                  onMouseEnter={() => setOpenGroup(group.id)}
                  onMouseLeave={() => setOpenGroup((g) => (g === group.id ? null : g))}
                >
                  <button
                    onClick={() => setOpenGroup(isOpen ? null : group.id)}
                    className={pillClass}
                    aria-haspopup="true"
                    aria-expanded={isOpen}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      } ${active ? 'text-slate-950' : 'text-amber-700'}`}
                    />
                  </button>

                  {isOpen && (
                    <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 z-50">
                      <div className="w-80 rounded-2xl border border-amber-500/30 bg-white p-2 shadow-2xl space-y-1 text-slate-800">
                        {group.items.map((navItem) => {
                          const Icon = navItem.icon;
                          const isActive = activeSection === navItem.id;
                          return (
                            <button
                              key={navItem.id}
                              onClick={() => handleNavClick(navItem.id)}
                              aria-current={isActive ? 'page' : undefined}
                              className={`w-full flex items-start gap-3 rounded-xl p-2.5 text-left transition-all cursor-pointer ${
                                isActive
                                  ? 'bg-amber-100/90 text-amber-950 border border-amber-500/40'
                                  : 'hover:bg-amber-50/80 text-slate-700 hover:text-amber-900 border border-transparent'
                              }`}
                            >
                              <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 shrink-0">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-bold leading-snug">{navItem.label}</div>
                                <div className="text-xs text-slate-500 leading-snug mt-0.5">{navItem.desc}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Right Column: Search, Admin & Language Switcher aligned with page right boundary */}
        <div className="flex items-center justify-end gap-1 sm:gap-2 shrink-0 z-10">
          {/* Admin Indicator */}
          {isAdmin && onOpenAdmin && (
            <button
              onClick={onOpenAdmin}
              className="flex h-9 sm:h-auto items-center justify-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-50/90 px-2.5 sm:py-1 text-xs font-bold text-emerald-800 shadow-sm hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
              title="Admin Session Active - Click to manage"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
              </span>
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}

          {/* Global Search Button */}
          <button
            onClick={onOpenSearch}
            className="flex h-9 w-9 sm:h-auto sm:w-auto items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white/90 sm:px-3 sm:py-1.5 text-xs text-slate-700 hover:border-amber-500 hover:text-amber-800 shadow-sm transition-colors focus:outline-none shrink-0 cursor-pointer"
            title="Global Search"
            aria-label="Global Search"
          >
            <Search className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden md:inline">{t.nav.search}</span>
            <kbd className="hidden rounded bg-slate-100 border border-slate-200 px-1 py-0.5 text-xs text-slate-500 md:inline">⌘K</kbd>
          </button>

          {/* Compact Dropdown Language Switcher (Flag + Native/Short Label) */}
          <LanguageSwitcher
            currentLang={currentLang}
            onLanguageChange={onLanguageChange}
            variant="navbar"
          />

          {/* Mobile & Tablet Menu Toggle (shown on screens < 1024px) */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-slate-300 bg-white/90 text-slate-700 hover:text-amber-700 shadow-sm lg:hidden focus:outline-none shrink-0 cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5 sm:h-6 sm:w-6" /> : <Menu className="h-5 w-5 sm:h-6 sm:w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile & tablet menu: the same four groups, stacked */}
      {mobileMenuOpen && (
        <nav
          aria-label={L('Main', 'Главное меню', 'मुख्य मेनू')}
          className="border-b border-amber-500/30 bg-white px-3 sm:px-6 pt-3 pb-6 lg:hidden animate-in fade-in slide-in-from-top-4 duration-200 space-y-4 shadow-2xl max-h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain"
        >
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenSearch();
            }}
            className="w-full flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600 cursor-pointer"
          >
            <Search className="h-4 w-4 text-amber-600" />
            <span>{t.nav.search}</span>
          </button>

          <button
            onClick={() => handleNavClick('home')}
            aria-current={activeSection === 'home' ? 'page' : undefined}
            className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 min-h-[44px] text-sm font-semibold cursor-pointer ${
              activeSection === 'home'
                ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-slate-950'
                : 'bg-amber-50/60 text-slate-800 border border-amber-200/60'
            }`}
          >
            <Compass className="h-4 w-4" />
            <span>{t.nav.home}</span>
          </button>

          {navGroups.map((group) => (
            <div key={group.id} className="space-y-2">
              <div className="px-1 text-xs font-bold uppercase tracking-wider text-amber-800">{group.label}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {group.items.map((navItem) => {
                  const Icon = navItem.icon;
                  const isActive = activeSection === navItem.id;
                  return (
                    <button
                      key={navItem.id}
                      onClick={() => handleNavClick(navItem.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 min-h-[48px] text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-slate-950 shadow-md shadow-amber-500/20'
                          : 'bg-slate-50 text-slate-800 hover:bg-amber-50/80 border border-slate-200/80'
                      }`}
                    >
                      <div className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${
                        isActive ? 'bg-black/10 text-slate-950' : 'bg-amber-500/15 text-amber-700'
                      }`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold leading-tight">{navItem.label}</div>
                        <div className={`text-xs leading-tight mt-0.5 line-clamp-1 ${isActive ? 'text-slate-900' : 'text-slate-500'}`}>
                          {navItem.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="border-t border-slate-200 pt-3">
            <LanguageSwitcher
              currentLang={currentLang}
              onLanguageChange={(lang) => {
                onLanguageChange(lang);
                setMobileMenuOpen(false);
              }}
              variant="drawer"
            />
          </div>
        </nav>
      )}
    </header>
  );
};
