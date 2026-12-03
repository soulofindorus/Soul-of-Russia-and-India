import React, { useState, useEffect } from 'react';
import { HeroicStory, WarEpoch, Language, VictoryQuote } from '../types';
import { heroicStoriesData, victoryQuotesData } from '../data/victoryData';
import { translations } from '../i18n/translations';
import {
  Flame,
  Shield,
  Medal,
  Award,
  Search,
  Calendar,
  MapPin,
  Quote,
  Clock,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  X,
  PlusCircle,
  Trash2,
  CheckCircle2,
  BookOpen,
  Share2,
  Check,
  Edit3,
  Upload,
  Play,
  Film,
  Video,
  Languages,
} from 'lucide-react';
import {
  readFileAsDataUrl,
  normalizeMediaUrl,
  resolveCachedMediaUrl,
  getDriveVideoEmbedUrl,
  handleMediaImageError,
} from '../utils/imageUpload';
import {
  savePersistentItem,
  loadPersistentItem,
  readSyncCache,
  PORTAL_DATA_SYNCED_EVENT,
} from '../utils/persistentStore';

interface VictoryViewProps {
  currentLang: Language;
  isAdmin?: boolean;
}

export const VictoryView: React.FC<VictoryViewProps> = ({ currentLang, isAdmin = false }) => {
  const t = translations[currentLang];

  // Dynamic stories state with synchronous IndexedDB/localStorage cache hydration
  const [stories, setStories] = useState<HeroicStory[]>(() => {
    const parsed = readSyncCache<HeroicStory[]>('sri_custom_heroic_stories');
    if (Array.isArray(parsed) && parsed.length > 0) {
      const defaultMap = new Map(heroicStoriesData.map((d) => [d.id, d]));
      // Merge curated default images if the saved item has no image or an old legacy placeholder
      return parsed.map((item: HeroicStory) => {
        const def = defaultMap.get(item.id);
        if (def && (!item.image || item.image.includes('photo-1544716278-ca5e3f4abd8c') || item.image.includes('photo-1518709268805-4e9042af9f23') || item.image.includes('photo-1509198397868-475647b2a1e5'))) {
          return { ...item, image: def.image };
        }
        return item;
      });
    }
    return heroicStoriesData;
  });

  // Tributes paid counter
  const [tributesCount, setTributesCount] = useState<number>(() => {
    const saved = localStorage.getItem('sri_victory_tributes');
    return saved ? parseInt(saved, 10) : 1945;
  });
  const [hasPaidTribute, setHasPaidTribute] = useState<boolean>(false);

  // Filters & Search
  const [selectedEpoch, setSelectedEpoch] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStory, setSelectedStory] = useState<HeroicStory | null>(null);
  const [copiedDirectLink, setCopiedDirectLink] = useState<boolean>(false);

  const handleCopyDirectLink = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}#victory`;
      await navigator.clipboard.writeText(url);
      setCopiedDirectLink(true);
      setTimeout(() => setCopiedDirectLink(false), 2500);
    } catch (e) {
      console.warn('Clipboard write failed', e);
    }
  };

  // Victory Quotes state with synchronous cache hydration
  const [victoryQuotes, setVictoryQuotes] = useState<VictoryQuote[]>(() => {
    const parsed = readSyncCache<VictoryQuote[]>('sri_victory_quotes');
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return victoryQuotesData;
  });

  useEffect(() => {
    const hydrateVictory = () => {
      loadPersistentItem<HeroicStory[]>('sri_custom_heroic_stories').then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setStories(saved);
        }
      });
      loadPersistentItem<VictoryQuote[]>('sri_victory_quotes').then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setVictoryQuotes(saved);
        }
      });
    };

    hydrateVictory();
    window.addEventListener(PORTAL_DATA_SYNCED_EVENT, hydrateVictory);
    return () => {
      window.removeEventListener(PORTAL_DATA_SYNCED_EVENT, hydrateVictory);
    };
  }, []);

  const [activeQuoteIndex, setActiveQuoteIndex] = useState<number>(0);
  const [quoteLangTab, setQuoteLangTab] = useState<'all' | 'en' | 'ru' | 'hi'>('all');
  const [editingQuote, setEditingQuote] = useState<VictoryQuote | null>(null);
  const [isEditQuoteModalOpen, setIsEditQuoteModalOpen] = useState<boolean>(false);

  // Sync active quote when an epoch filter is selected
  useEffect(() => {
    if (selectedEpoch !== 'all') {
      const matchIdx = victoryQuotes.findIndex((q) => q.epoch === selectedEpoch);
      if (matchIdx !== -1) {
        setActiveQuoteIndex(matchIdx);
      }
    }
  }, [selectedEpoch, victoryQuotes]);

  const activeQuote = victoryQuotes[activeQuoteIndex] || victoryQuotes[0];

  const handleNextQuote = () => {
    setActiveQuoteIndex((prev) => (prev + 1) % victoryQuotes.length);
  };

  const handlePrevQuote = () => {
    setActiveQuoteIndex((prev) => (prev - 1 + victoryQuotes.length) % victoryQuotes.length);
  };

  const handleStartEditQuote = (quote: VictoryQuote) => {
    setEditingQuote({ ...quote });
    setIsEditQuoteModalOpen(true);
  };

  const handleSaveEditQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuote) return;
    const normalizedQuote: VictoryQuote = {
      ...editingQuote,
      portraitUrl: normalizeMediaUrl(editingQuote.portraitUrl),
    };
    setVictoryQuotes((prev) => {
      const updated = prev.map((q) => (q.id === editingQuote.id ? normalizedQuote : q));
      void savePersistentItem('sri_victory_quotes', updated);
      return updated;
    });
    setIsEditQuoteModalOpen(false);
    setEditingQuote(null);
  };

  const handleQuoteMediaUpload = async (file: File) => {
    setIsUploadingMedia(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (editingQuote) {
        if (file.type.startsWith('video/')) {
          setEditingQuote({ ...editingQuote, videoUrl: dataUrl });
        } else {
          setEditingQuote({ ...editingQuote, portraitUrl: dataUrl });
        }
      }
    } catch (err) {
      console.error('Failed to read media file', err);
    } finally {
      setIsUploadingMedia(false);
    }
  };

  // Video renderer supporting YouTube embed + direct MP4/WebM + Gallery Base64 data URLs
  const renderVideoPlayer = (videoUrl?: string, title?: string) => {
    if (!videoUrl) {
      return (
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-950/90 border border-slate-800 flex flex-col items-center justify-center text-slate-400 p-6 text-center space-y-2">
          <Film className="h-10 w-10 text-amber-500/70" />
          <p className="text-xs text-slate-300 font-semibold">{title || 'Historical Chronicle Video'}</p>
          <p className="text-xs text-slate-500">Video can be added via the Edit button below</p>
        </div>
      );
    }

    // Check if YouTube URL
    const ytMatch = videoUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (ytMatch) {
      const embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}`;
      return (
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl border border-red-500/40">
          <iframe
            src={embedUrl}
            title={title || 'Victory Chronicle Video'}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }

    // Check if Google Drive Video URL
    const driveEmbed = getDriveVideoEmbedUrl(videoUrl);
    if (driveEmbed) {
      return (
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl border border-red-500/40">
          <iframe
            src={driveEmbed}
            title={title || 'Google Drive Victory Chronicle Video'}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }

    // Direct MP4 / WebM or Base64 uploaded video from device gallery
    return (
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl border border-red-500/40 flex items-center justify-center">
        <video
          src={videoUrl}
          controls
          playsInline
          preload="metadata"
          className="w-full h-full object-contain rounded-2xl"
        >
          Your browser does not support the video tag.
        </video>
      </div>
    );
  };

  // Admin Add Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTitleRu, setNewTitleRu] = useState('');
  const [newEpoch, setNewEpoch] = useState<WarEpoch>('ww2-great-patriotic');
  const [newWarName, setNewWarName] = useState('');
  const [newHeroName, setNewHeroName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newDates, setNewDates] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newHeroAction, setNewHeroAction] = useState('');
  const [newStory, setNewStory] = useState('');
  const [newQuote, setNewQuote] = useState('');
  const [newImage, setNewImage] = useState('');
  const [newBadge, setNewBadge] = useState('');

  const handlePayTribute = () => {
    if (hasPaidTribute) return;
    const newCount = tributesCount + 1;
    setTributesCount(newCount);
    setHasPaidTribute(true);
    localStorage.setItem('sri_victory_tributes', newCount.toString());
  };

  const handleCreateStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHeroName.trim() || !newWarName.trim()) return;

    const created: HeroicStory = {
      id: `hero-custom-${Date.now()}`,
      title: newTitle.trim() || `The Heroic Stand of ${newHeroName.trim()}`,
      titleRu: newTitleRu.trim() || `Подвиг героя: ${newHeroName.trim()}`,
      epoch: newEpoch,
      warName: newWarName.trim(),
      warNameRu: newWarName.trim(),
      heroName: newHeroName.trim(),
      heroNameRu: newHeroName.trim(),
      roleOrRank: newRole.trim() || 'Heroic Combatant',
      roleOrRankRu: newRole.trim() || 'Герой Отечества',
      dates: newDates.trim() || 'Historical Period',
      location: newLocation.trim() || 'Eastern European Battlefield',
      locationRu: newLocation.trim() || 'Поле ратной славы',
      heroAction: newHeroAction.trim() || 'Demonstrated supreme valour and bravery in defense of the homeland.',
      heroActionRu: newHeroAction.trim() || 'Проявил беспримерное мужество и отвагу.',
      story: newStory.trim() || 'A chronicle of extraordinary courage and sacrifice.',
      storyRu: newStory.trim() || 'Летопись ратной славы и самопожертвования.',
      quote: newQuote.trim(),
      quoteRu: newQuote.trim(),
      image: newImage.trim() || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1000&q=80',
      badge: newBadge.trim() || 'Heroic Chronicle',
    };

    setStories((prev) => {
      const updated = [created, ...prev];
      void savePersistentItem('sri_custom_heroic_stories', updated);
      return updated;
    });

    setIsAddModalOpen(false);
    setNewTitle('');
    setNewTitleRu('');
    setNewHeroName('');
    setNewWarName('');
    setNewRole('');
    setNewDates('');
    setNewLocation('');
    setNewHeroAction('');
    setNewStory('');
    setNewQuote('');
    setNewImage('');
    setNewBadge('');
  };

  // Editing story state & upload/delete UI states
  const [editingStory, setEditingStory] = useState<HeroicStory | null>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [confirmDeleteStoryId, setConfirmDeleteStoryId] = useState<string | null>(null);

  const handleStartEditStory = (story: HeroicStory, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingStory({ ...story });
  };

  const handleSaveEditStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStory) return;

    const normalizedStory: HeroicStory = {
      ...editingStory,
      image: normalizeMediaUrl(editingStory.image),
    };

    setStories((prev) => {
      const updated = prev.map((s) => (s.id === editingStory.id ? normalizedStory : s));
      void savePersistentItem('sri_custom_heroic_stories', updated);
      return updated;
    });

    if (selectedStory?.id === editingStory.id) {
      setSelectedStory(normalizedStory);
    }
    setEditingStory(null);
  };

  const handleStoryImageUpload = async (file: File, isEditing: boolean) => {
    setIsUploadingMedia(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (isEditing) {
        setEditingStory((prev) => (prev ? { ...prev, image: dataUrl } : null));
      } else {
        setNewImage(dataUrl);
      }
    } catch (err) {
      console.error('Failed to read image file', err);
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleStoryVideoUpload = async (file: File) => {
    setIsUploadingMedia(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setEditingStory((prev) => (prev ? { ...prev, videoUrl: dataUrl } : null));
    } catch (err) {
      console.error('Failed to read video file', err);
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleDeleteStory = (id: string) => {
    setStories((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      void savePersistentItem('sri_custom_heroic_stories', updated);
      return updated;
    });
    if (selectedStory?.id === id) {
      setSelectedStory(null);
    }
    setConfirmDeleteStoryId(null);
  };

  const epochLabels: { id: string; labelEn: string; labelRu: string; labelHi: string }[] = [
    { id: 'all', labelEn: 'All Epochs (Все эпохи)', labelRu: 'Все эпохи', labelHi: 'सभी काल' },
    { id: 'kievan-rus', labelEn: 'Kievan Rus & Medieval (1242–1380)', labelRu: 'Древняя Русь (1242–1380)', labelHi: 'प्राचीन रूस (1242–1380)' },
    { id: 'time-of-troubles', labelEn: 'Time of Troubles (1612)', labelRu: 'Смутное время (1612)', labelHi: 'संकट काल (1612)' },
    { id: 'peasant-uprisings', labelEn: 'Peasant Uprisings (1670–1775)', labelRu: 'Крестьянские восстания', labelHi: 'किसान विद्रोह (1670–1775)' },
    { id: 'napoleonic-1812', labelEn: 'Patriotic War of 1812 (Napoleon)', labelRu: 'Отечественная война 1812', labelHi: '1812 का युद्ध (नेपोलियन)' },
    { id: 'crimean-war', labelEn: 'Crimean War (1853–1856)', labelRu: 'Крымская война (1853–1856)', labelHi: 'क्रीमिया युद्ध (1853–1856)' },
    { id: 'ww1', labelEn: 'World War I (1914–1918)', labelRu: 'Первая мировая (1914–1918)', labelHi: 'प्रथम विश्व युद्ध' },
    { id: 'civil-war', labelEn: 'Civil War (1917–1922)', labelRu: 'Гражданская война', labelHi: 'गृहयुद्ध (1917–1922)' },
    { id: 'ww2-great-patriotic', labelEn: 'Great Patriotic War (WWII 1941–1945)', labelRu: 'Великая Отечественная (1941–1945)', labelHi: 'महान देशभक्ति युद्ध (1941–1945)' },
    { id: 'modern-valour', labelEn: 'Modern Valour (Till Today)', labelRu: 'Современный героизм', labelHi: 'आधुनिक शौर्य (आज तक)' },
  ];

  const filteredStories = stories.filter((story) => {
    const matchesEpoch = selectedEpoch === 'all' || story.epoch === selectedEpoch;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return matchesEpoch;

    const matchesQuery =
      story.title.toLowerCase().includes(q) ||
      story.titleRu.toLowerCase().includes(q) ||
      story.heroName.toLowerCase().includes(q) ||
      story.heroNameRu.toLowerCase().includes(q) ||
      story.warName.toLowerCase().includes(q) ||
      story.warNameRu.toLowerCase().includes(q) ||
      story.location.toLowerCase().includes(q) ||
      story.heroAction.toLowerCase().includes(q) ||
      story.heroActionRu.toLowerCase().includes(q);

    return matchesEpoch && matchesQuery;
  });

  return (
    <section className="min-h-screen py-10 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 sm:space-y-12 w-full flex flex-col items-center animate-fade-in">
      {/* Memorial Header with Eternal Flame */}
      <div className="text-center space-y-4 max-w-4xl mx-auto w-full">
        <div className="inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-gradient-to-r from-red-950/60 via-amber-950/40 to-red-950/60 px-4 py-1 text-xs font-bold tracking-wider text-amber-300 uppercase shadow-md">
          <Flame className="h-4 w-4 text-red-500 animate-pulse" />
          <span>Вечная слава героям • Immortal Memorial of Valour</span>
          <Flame className="h-4 w-4 text-red-500 animate-pulse" />
        </div>

        <h1 className="font-cinzel text-3xl xs:text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-wide break-words drop-shadow-sm">
          {currentLang === 'ru'
            ? 'ПАМЯТЬ ПОБЕДЫ'
            : currentLang === 'hi'
            ? 'विजय की स्मृति (ПАМЯТЬ ПОБЕДЫ)'
            : 'MEMORY OF VICTORY'}
        </h1>

        <p className="text-sm sm:text-lg text-slate-700 leading-relaxed font-serif-culture max-w-3xl mx-auto">
          {currentLang === 'ru'
            ? 'Летопись ратной славы, самопожертвования и народного подвига: от богатырских битв Древней Руси, крестьянских восстаний и Отечественной войны 1812 года до Великой Отечественной войны и современных героев.'
            : currentLang === 'hi'
            ? 'प्राचीन कीवियन रूस, किसान विद्रोह, 1812 के नेपोलियन युद्ध, प्रथम व द्वितीय विश्व युद्ध से लेकर आज तक के अमर वीरों, उनके ऐतिहासिक युद्धों और आत्मबलिदान की गौरवशाली गाथा।'
            : 'A chronicle of heroic warfare, self-sacrifice, and popular fortitude: from the bogatyr shields of Kievan Rus, peasant uprisings, and the Patriotic War of 1812 against Napoleon, to the Great Patriotic War (WWII) and modern defenders.'}
        </p>

        {/* Tribute & Eternal Flame Action Banner */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3 sm:gap-6">
          <button
            onClick={handlePayTribute}
            className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-bold shadow-lg transition-all cursor-pointer ${
              hasPaidTribute
                ? 'bg-red-800 text-white cursor-default'
                : 'bg-gradient-to-r from-red-600 to-amber-600 text-white hover:from-red-500 hover:to-amber-500 hover:scale-105 active:scale-95'
            }`}
          >
            <Flame className="h-4 w-4 text-amber-200 fill-amber-300" />
            <span>
              {hasPaidTribute
                ? currentLang === 'ru'
                  ? 'Дань памяти отдана'
                  : 'Tribute Honoured'
                : currentLang === 'ru'
                ? 'Почтить память героев'
                : 'Pay Tribute to the Fallen'}
            </span>
            <span className="ml-1 rounded-full bg-black/30 px-2 py-0.5 text-xs font-mono">
              {tributesCount.toLocaleString()}
            </span>
          </button>

            {isAdmin && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 rounded-full border border-amber-500 bg-amber-500/10 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-800 hover:bg-amber-500 hover:text-slate-950 transition-all cursor-pointer shadow-sm"
            >
              <PlusCircle className="h-4 w-4" />
              <span>+ Add Heroic Chronicle (Admin)</span>
            </button>
          )}

          {/* Quick Direct Link Share Button */}
          <button
            onClick={handleCopyDirectLink}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold shadow-sm transition-all border ${
              copiedDirectLink
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-white text-slate-700 border-slate-300 hover:border-amber-500 hover:text-amber-800'
            }`}
            title="Copy Direct Link to Memory of Victory"
          >
            {copiedDirectLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-white" />
                <span className="font-bold">Copied Direct Link!</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-amber-600" />
                <span>Share: victory.*</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Epochs Navigation & Filter Toolbar */}
      <div className="w-full space-y-4">
        {/* Search Bar */}
        <div className="relative max-w-xl mx-auto w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              currentLang === 'ru'
                ? 'Поиск по герою, войне, дате или подвигу (Александр Невский, Бородино, Сталинград...)'
                : 'Search hero, war, date, location, or deed (Nevsky, Borodino, Stalingrad, Panfilov...)'
            }
            className="w-full rounded-2xl border border-slate-300 bg-white/90 pl-10 pr-4 py-3 text-xs sm:text-sm text-slate-800 shadow-sm focus:border-red-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Horizontal Epoch Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin max-w-full justify-start sm:justify-center">
          {epochLabels.map((ep) => {
            const isSelected = selectedEpoch === ep.id;
            const count =
              ep.id === 'all' ? stories.length : stories.filter((s) => s.epoch === ep.id).length;

            return (
              <button
                key={ep.id}
                onClick={() => setSelectedEpoch(ep.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-red-800 text-white font-bold shadow-md scale-105'
                    : 'bg-white/80 text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <span>
                  {currentLang === 'ru' ? ep.labelRu : currentLang === 'hi' ? ep.labelHi : ep.labelEn}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-xs ${
                    isSelected ? 'bg-red-950 text-amber-300' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          VICTORY QUOTE & HISTORICAL VIDEO CARD
          Inspirational quotes from historic figures with trilingual translations
          (English, Russian, Hindi) and embedded documentary/memorial videos.
          ========================================================================= */}
      <div className="w-full relative overflow-hidden rounded-3xl border-2 border-amber-500/50 bg-gradient-to-br from-[#0c1424] via-[#111c33] to-[#1c0f1a] p-5 sm:p-8 shadow-2xl text-slate-200">
        {/* Subtle decorative background watermark */}
        <div className="absolute -top-12 -right-12 h-64 w-64 rounded-full bg-red-600/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

        {/* Card Header & Controls */}
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-red-600/30 to-amber-600/30 border border-amber-500/40 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Flame className="h-3.5 w-3.5 text-red-400 animate-pulse" />
              <span>Victory Quote • Цитата ратной славы • विजय का अमर उद्घोष</span>
              <Medal className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-white tracking-wide">
              {currentLang === 'ru'
                ? 'Слова непоколебимого духа и воинской чести'
                : currentLang === 'hi'
                ? 'ऐतिहासिक सेनानायकों के अमर विचार एवं शौर्य गाथा'
                : 'Inspirational Words of Courage & Sovereign Fortitude'}
            </h2>
            <p className="text-xs text-slate-400">
              {currentLang === 'ru'
                ? 'Цитаты полководцев и защитников Отечества с переводами на 3 языка и документальной хроникой'
                : currentLang === 'hi'
                ? 'ऐतिहासिक हस्तियों के प्रेरक विचार अंग्रेजी, रूसी और हिन्दी में एवं ऐतिहासिक वीडियो'
                : 'Iconic quotes from commanders and martyrs in English, Russian, and Hindi with documentary video chronicles'}
            </p>
          </div>

          {/* Quick Quote Navigation */}
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <span className="text-xs font-semibold text-slate-400 hidden sm:inline mr-1">
              {activeQuoteIndex + 1} / {victoryQuotes.length}
            </span>
            <button
              onClick={handlePrevQuote}
              className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-amber-300 border border-slate-700 hover:border-amber-500/50 transition-all cursor-pointer shadow"
              title="Previous Quote"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={handleNextQuote}
              className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-amber-300 border border-slate-700 hover:border-amber-500/50 transition-all cursor-pointer shadow"
              title="Next Quote"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {isAdmin && (
              <button
                onClick={() => handleStartEditQuote(activeQuote)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold cursor-pointer transition-all ml-1"
                title="Edit Quote, Translations & Video (Admin)"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Quote / Video</span>
              </button>
            )}
          </div>
        </div>

        {/* Historic Figure Selector Pills */}
        <div className="relative z-10 flex items-center gap-2 overflow-x-auto py-3 scrollbar-thin text-xs">
          <span className="text-xs font-bold text-slate-400 shrink-0 uppercase tracking-wider">
            {currentLang === 'ru' ? 'Герои:' : currentLang === 'hi' ? 'नायक:' : 'Select Figure:'}
          </span>
          {victoryQuotes.map((vq, idx) => (
            <button
              key={vq.id}
              onClick={() => setActiveQuoteIndex(idx)}
              className={`shrink-0 px-3 py-1 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                idx === activeQuoteIndex
                  ? 'bg-gradient-to-r from-red-600 to-amber-600 text-white font-bold border-amber-400 shadow-md'
                  : 'bg-slate-900/60 hover:bg-slate-800 text-slate-300 border-slate-800'
              }`}
            >
              {currentLang === 'ru' ? vq.figureNameRu : currentLang === 'hi' ? vq.figureNameHi : vq.figureName} ({vq.yearOrDate})
            </button>
          ))}
        </div>

        {/* Main Content Grid: Quote details + Video Theater */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-2">
          {/* Left Column: Historic Figure & Trilingual Quotes (7 cols) */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4 bg-slate-900/80 rounded-2xl p-5 sm:p-6 border border-slate-800 shadow-inner">
            <div className="space-y-4">
              {/* Figure Profile & Epoch Info */}
              <div className="flex items-center gap-3.5 border-b border-slate-800 pb-4">
                <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl overflow-hidden border-2 border-amber-500/60 shadow-lg shrink-0 bg-slate-950">
                  <img
                    loading="lazy"
                    decoding="async"
                    src={resolveCachedMediaUrl(activeQuote.portraitUrl)}
                    referrerPolicy="no-referrer"
                    alt={activeQuote.figureName}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      void handleMediaImageError(
                        e.currentTarget,
                        activeQuote.portraitUrl,
                        'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=400&q=80'
                      );
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-cinzel text-lg sm:text-xl font-bold text-white truncate">
                      {currentLang === 'ru'
                        ? activeQuote.figureNameRu
                        : currentLang === 'hi'
                        ? activeQuote.figureNameHi
                        : activeQuote.figureName}
                    </h3>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-red-950 text-red-300 border border-red-800 shrink-0">
                      {activeQuote.yearOrDate}
                    </span>
                  </div>
                  <p className="text-xs text-amber-300 font-semibold mt-0.5">
                    {currentLang === 'ru'
                      ? activeQuote.figureTitleRu
                      : currentLang === 'hi'
                      ? activeQuote.figureTitleHi
                      : activeQuote.figureTitle}
                  </p>
                  <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
                    <Shield className="h-3 w-3 text-red-400 shrink-0" />
                    <span className="truncate">
                      {currentLang === 'ru'
                        ? activeQuote.warOrEpochRu
                        : currentLang === 'hi'
                        ? activeQuote.warOrEpochHi
                        : activeQuote.warOrEpoch}
                    </span>
                  </p>
                </div>
              </div>

              {/* Language Selector Tabs */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 text-xs font-bold text-slate-400">
                  <Languages className="h-3.5 w-3.5 text-amber-400" />
                  <span>{currentLang === 'ru' ? 'Язык цитаты:' : currentLang === 'hi' ? 'भाषा विकल्प:' : 'Quote Translation:'}</span>
                </div>
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                  <button
                    onClick={() => setQuoteLangTab('all')}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                      quoteLangTab === 'all'
                        ? 'bg-amber-500 text-slate-950 shadow font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All 3 (Все 3)
                  </button>
                  <button
                    onClick={() => setQuoteLangTab('en')}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                      quoteLangTab === 'en'
                        ? 'bg-amber-500 text-slate-950 shadow font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    🇬🇧 EN
                  </button>
                  <button
                    onClick={() => setQuoteLangTab('ru')}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                      quoteLangTab === 'ru'
                        ? 'bg-amber-500 text-slate-950 shadow font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    🇷🇺 RU
                  </button>
                  <button
                    onClick={() => setQuoteLangTab('hi')}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                      quoteLangTab === 'hi'
                        ? 'bg-amber-500 text-slate-950 shadow font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    🇮🇳 HI
                  </button>
                </div>
              </div>

              {/* Trilingual Quotes Render */}
              <div className="space-y-3">
                {(quoteLangTab === 'all' || quoteLangTab === 'en') && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs sm:text-sm text-slate-200 relative pl-4 border-l-4 border-l-amber-500">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">
                      <span>🇬🇧 English Translation</span>
                    </div>
                    <p className="font-serif-culture italic text-slate-100 leading-relaxed">
                      "{activeQuote.quote}"
                    </p>
                  </div>
                )}

                {(quoteLangTab === 'all' || quoteLangTab === 'ru') && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs sm:text-sm text-slate-200 relative pl-4 border-l-4 border-l-red-500">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-400 mb-1">
                      <span>🇷🇺 Русский оригинал</span>
                    </div>
                    <p className="font-serif-culture italic text-slate-100 leading-relaxed">
                      "{activeQuote.quoteRu}"
                    </p>
                  </div>
                )}

                {(quoteLangTab === 'all' || quoteLangTab === 'hi') && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs sm:text-sm text-slate-200 relative pl-4 border-l-4 border-l-orange-500">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-400 mb-1">
                      <span>🇮🇳 हिन्दी अनुवाद</span>
                    </div>
                    <p className="font-serif-culture italic text-slate-100 leading-relaxed">
                      "{activeQuote.quoteHi}"
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Historical Significance Note */}
            {activeQuote.significance && (
              <div className="border-t border-slate-800 pt-3 text-xs text-slate-400 flex items-start gap-2">
                <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong>
                    {currentLang === 'ru'
                      ? 'Историческое значение: '
                      : currentLang === 'hi'
                      ? 'ऐतिहासिक महत्व: '
                      : 'Historical Significance: '}
                  </strong>
                  {currentLang === 'ru'
                    ? activeQuote.significanceRu || activeQuote.significance
                    : currentLang === 'hi'
                    ? activeQuote.significanceHi || activeQuote.significance
                    : activeQuote.significance}
                </span>
              </div>
            )}
          </div>

          {/* Right Column: Historical Chronicle Video Player (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-3 bg-slate-900/80 rounded-2xl p-5 border border-slate-800 shadow-inner">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Film className="h-4 w-4 text-red-500" />
                  <span>
                    {currentLang === 'ru'
                      ? 'Видеохроника подвига'
                      : currentLang === 'hi'
                      ? 'ऐतिहासिक वीडियो व वृत्तचित्र'
                      : 'Historical Video Chronicle'}
                  </span>
                </div>
                <span className="text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                  {activeQuote.videoUrl ? 'HD Video' : 'Documentary'}
                </span>
              </div>

              {/* Playable Video Embed or Player */}
              <div className="w-full">
                {renderVideoPlayer(activeQuote.videoUrl, activeQuote.videoTitle)}
              </div>

              <div className="space-y-1">
                <h4 className="text-xs font-bold text-slate-200">
                  {activeQuote.videoTitle || 'Historical Chronicle & Battle Memorial'}
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {currentLang === 'ru'
                    ? 'Документальные кадры и хроника ратной славы. Вы можете отредактировать ссылку или загрузить видео из своей галереи.'
                    : currentLang === 'hi'
                    ? 'ऐतिहासिक वृत्तचित्र एवं शौर्य गाथा। आप लिंक बदल सकते हैं अथवा गैलरी से वीडियो अपलोड कर सकते हैं।'
                    : 'Documentary footage & memorial tribute. You can edit this video or upload clips directly from your gallery.'}
                </p>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Heroic Chronicles Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 w-full">
        {filteredStories.map((story) => {
          return (
            <div
              key={story.id}
              onClick={() => setSelectedStory(story)}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 bg-white/95 p-5 sm:p-6 shadow-md transition-all duration-300 hover:-translate-y-1 hover:border-red-500/60 hover:shadow-xl cursor-pointer"
            >
              {/* Top Accent Ribbon */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-amber-500 to-red-600" />

              {/* Hero & War Topic Photo Container */}
              <div className="relative h-48 sm:h-52 w-full overflow-hidden rounded-2xl bg-slate-900 border border-slate-100 shadow-inner -mt-1 mb-3">
                <img
                  src={resolveCachedMediaUrl(story.image) || 'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=1200&q=80'}
                  referrerPolicy="no-referrer"
                  alt={currentLang === 'ru' ? story.heroNameRu : story.heroName}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  loading="lazy"
                  onError={(e) => {
                    void handleMediaImageError(
                      e.currentTarget,
                      story.image,
                      'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=1200&q=80'
                    );
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                {/* Overlaid Badges */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-red-600/90 backdrop-blur-md px-3 py-1 text-xs font-bold text-white shadow-md uppercase tracking-wider truncate max-w-[200px]">
                    {currentLang === 'ru' ? story.warNameRu : story.warName}
                  </span>
                  <span className="rounded-full bg-black/60 backdrop-blur-md px-2.5 py-1 text-xs font-semibold text-amber-300 shadow-md flex items-center gap-1 shrink-0">
                    <Calendar className="h-2.5 w-2.5 text-amber-400" />
                    <span>{story.dates}</span>
                  </span>
                </div>

                {/* Bottom Photo Overlay */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 bg-black/70 backdrop-blur-md px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                    <Medal className="h-3 w-3 text-amber-400" />
                    <span className="truncate max-w-[170px]">{story.badge || (currentLang === 'ru' ? 'Герой Отечества' : 'Heroic Defender')}</span>
                  </span>
                  {story.solidarityNote && (
                    <span className="text-xs bg-red-700/90 text-white font-bold px-2 py-0.5 rounded-md shadow flex items-center gap-1">
                      <span>🇷🇺</span><span>🤝</span><span>🇮🇳</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                {/* Hero Name & Rank */}
                <div>
                  <h3 className="font-cinzel text-xl font-bold text-slate-900 group-hover:text-red-700 transition-colors">
                    {currentLang === 'ru' ? story.heroNameRu : story.heroName}
                  </h3>
                  <p className="text-xs font-semibold text-amber-800">
                    {currentLang === 'ru' ? story.roleOrRankRu : story.roleOrRank}
                  </p>
                </div>

                {/* Location */}
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-red-500 shrink-0" />
                  <span className="truncate">{currentLang === 'ru' ? story.locationRu || story.location : story.location}</span>
                </div>

                {/* Heroic Deed Summary */}
                <div className="rounded-2xl border border-red-100 bg-red-50/50 p-3.5 text-xs text-slate-800 leading-relaxed font-serif-culture">
                  <span className="font-bold text-red-900 block mb-1">
                    {currentLang === 'ru' ? 'Ратный подвиг:' : 'Heroic Feat & Sacrifice:'}
                  </span>
                  {currentLang === 'ru' ? story.heroActionRu : story.heroAction}
                </div>

                {/* Historical Quotation */}
                {story.quote && (
                  <div className="relative pl-3 border-l-2 border-amber-500 text-xs italic text-slate-600">
                    <Quote className="h-3 w-3 text-amber-600 inline mr-1 -mt-1 opacity-60" />
                    <span>"{currentLang === 'ru' ? story.quoteRu || story.quote : story.quote}"</span>
                  </div>
                )}

                {/* Indo-Soviet / Bilateral Solidarity badge if present */}
                {story.solidarityNote && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-900 flex items-center gap-2">
                    <Medal className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>{currentLang === 'ru' ? story.solidarityNoteRu || story.solidarityNote : story.solidarityNote}</span>
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-bold text-red-700 group-hover:translate-x-1 transition-transform">
                  <span>{currentLang === 'ru' ? 'Читать хронику' : 'Inspect Dossier'}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>

                {isAdmin && (
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={(e) => handleStartEditStory(story, e)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-lg transition-colors cursor-pointer"
                      title="Edit chronicle & photo (Admin)"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-amber-600" />
                      <span>Edit</span>
                    </button>
                    {confirmDeleteStoryId === story.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDeleteStory(story.id)}
                          className="rounded-lg bg-red-600 px-2 py-1 text-xs font-bold text-white cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setConfirmDeleteStoryId(null)}
                          className="rounded-lg bg-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteStoryId(story.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        title="Delete chronicle (Admin)"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredStories.length === 0 && (
        <div className="text-center py-16 space-y-3">
          <Shield className="h-12 w-12 text-slate-400 mx-auto opacity-50" />
          <h3 className="font-cinzel text-lg font-bold text-slate-700">No heroic chronicles matched your query</h3>
          <p className="text-xs text-slate-500">Try broadening your search term or select "All Epochs".</p>
        </div>
      )}

      {/* Hero Dossier Detail Modal */}
      {selectedStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-red-500/40 bg-[#0d1424] p-6 sm:p-8 shadow-2xl text-slate-200 scrollbar-thin">
            {/* Close Button */}
            <button
              onClick={() => setSelectedStory(null)}
              className="absolute top-5 right-5 rounded-full bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-6">
              {/* Hero Memorial Photo Banner */}
              <div className="relative h-64 sm:h-72 w-full overflow-hidden rounded-2xl border border-red-500/40 bg-slate-950 shadow-2xl">
                <img
                  loading="lazy"
                  decoding="async"
                  src={resolveCachedMediaUrl(selectedStory.image) || 'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=1200&q=80'}
                  referrerPolicy="no-referrer"
                  alt={currentLang === 'ru' ? selectedStory.heroNameRu : selectedStory.heroName}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    void handleMediaImageError(
                      e.currentTarget,
                      selectedStory.image,
                      'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=1200&q=80'
                    );
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d1424] via-black/30 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-300 bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-1.5 shadow-lg">
                    <Shield className="h-3.5 w-3.5 text-amber-400" />
                    <span>{selectedStory.badge || 'Heroic Chronicle'}</span>
                  </span>
                  {selectedStory.solidarityNote && (
                    <span className="text-xs bg-red-600/90 text-white font-bold px-3 py-1.5 rounded-xl backdrop-blur-md shadow-lg border border-red-400/40">
                      🇷🇺 🤝 🇮🇳 {currentLang === 'ru' ? 'Братская солидарность' : 'Brotherly Solidarity'}
                    </span>
                  )}
                </div>
              </div>

              {/* Header Badge */}
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                <Medal className="h-4 w-4 text-amber-400" />
                <span>{selectedStory.badge || 'Heroic Dossier of Valour'}</span>
              </div>

              {/* Title & Name */}
              <div>
                <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-white">
                  {currentLang === 'ru' ? selectedStory.heroNameRu : selectedStory.heroName}
                </h2>
                <p className="text-sm text-amber-300 mt-1 font-semibold">
                  {currentLang === 'ru' ? selectedStory.roleOrRankRu : selectedStory.roleOrRank}
                </p>
              </div>

              {/* Meta Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-900/70 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-red-400 shrink-0" />
                  <span>
                    <strong>{currentLang === 'ru' ? 'Сражение / Война:' : 'Battle / War:'}</strong>{' '}
                    {currentLang === 'ru' ? selectedStory.warNameRu : selectedStory.warName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>
                    <strong>{currentLang === 'ru' ? 'Даты подвига:' : 'Date:'}</strong> {selectedStory.dates}
                  </span>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <MapPin className="h-4 w-4 text-blue-400 shrink-0" />
                  <span>
                    <strong>{currentLang === 'ru' ? 'Место подвига:' : 'Location:'}</strong>{' '}
                    {currentLang === 'ru' ? selectedStory.locationRu || selectedStory.location : selectedStory.location}
                  </span>
                </div>
              </div>

              {/* Heroic Feat Highlight */}
              <div className="rounded-2xl border border-red-500/40 bg-red-950/30 p-4 space-y-1">
                <span className="text-xs font-bold text-red-300 uppercase tracking-wider block">
                  {currentLang === 'ru' ? 'Бессмертный подвиг:' : 'The Heroic Action & Sacrifice:'}
                </span>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-serif-culture">
                  {currentLang === 'ru' ? selectedStory.heroActionRu : selectedStory.heroAction}
                </p>
              </div>

              {/* Full Historical Chronicle */}
              <div className="space-y-2">
                <h4 className="font-cinzel text-sm font-bold text-amber-300">
                  {currentLang === 'ru' ? 'Историческая летопись' : 'Full Historical Narrative'}
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-serif-culture whitespace-pre-line">
                  {currentLang === 'ru' ? selectedStory.storyRu : selectedStory.story}
                </p>
              </div>

              {/* Historical Quotation & Historic Words (Trilingual) */}
              {(selectedStory.quote || selectedStory.quoteRu || selectedStory.quoteHi) && (
                <div className="rounded-2xl border-l-4 border-amber-500 bg-gradient-to-r from-amber-500/15 via-red-950/20 to-transparent p-4 sm:p-5 text-xs sm:text-sm text-amber-200 space-y-2.5 shadow-inner">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <Quote className="h-4 w-4 text-amber-400" />
                    <span>Historical Words & Testament</span>
                  </div>
                  {selectedStory.quote && (
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-400/80">English</span>
                      <p className="italic text-slate-100 font-serif-culture">
                        "{selectedStory.quote}"
                      </p>
                    </div>
                  )}
                  {selectedStory.quoteRu && (
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-300/80">Русский</span>
                      <p className="italic text-amber-100/90 font-serif-culture">
                        "{selectedStory.quoteRu}"
                      </p>
                    </div>
                  )}
                  {selectedStory.quoteHi && (
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-orange-400/80">हिन्दी</span>
                      <p className="italic text-orange-100/90 font-serif-culture">
                        "{selectedStory.quoteHi}"
                      </p>
                    </div>
                  )}
                  {selectedStory.quoteAuthor && (
                    <p className="text-xs font-semibold text-amber-400 text-right mt-1">
                      — {selectedStory.quoteAuthor}
                    </p>
                  )}
                </div>
              )}

              {/* Story Documentary Video */}
              {selectedStory.videoUrl && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-400">
                    <span className="flex items-center gap-2">
                      <Film className="h-4 w-4 text-amber-400" />
                      <span>{selectedStory.videoTitle || (currentLang === 'ru' ? 'Историческая кинохроника' : 'Historical Video Chronicle')}</span>
                    </span>
                    <span className="text-xs text-slate-400 normal-case">Video Chronicle</span>
                  </div>
                  <div className="rounded-2xl overflow-hidden border border-amber-500/30 bg-black/80 shadow-lg">
                    {renderVideoPlayer(selectedStory.videoUrl, selectedStory.videoTitle || selectedStory.heroName)}
                  </div>
                </div>
              )}

              {/* Legacy / Outcome */}
              {selectedStory.outcomeOrLegacy && (
                <div className="border-t border-slate-800 pt-4 text-xs text-slate-400">
                  <strong className="text-slate-300 block mb-1">
                    {currentLang === 'ru' ? 'Память и историческое наследие:' : 'Historical Legacy & Memorial:'}
                  </strong>
                  <span>{currentLang === 'ru' ? selectedStory.outcomeOrLegacyRu || selectedStory.outcomeOrLegacy : selectedStory.outcomeOrLegacy}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                {isAdmin ? (
                  <button
                    onClick={() => handleStartEditStory(selectedStory)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>Edit Chronicle & Photo</span>
                  </button>
                ) : (
                  <div />
                )}
                <button
                  onClick={() => setSelectedStory(null)}
                  className="rounded-xl bg-slate-800 hover:bg-slate-700 px-5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  Close Dossier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Add Heroic Story Modal */}
      {isAdmin && isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-amber-500/40 bg-[#0c1424] p-6 shadow-2xl text-slate-200 scrollbar-thin">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <h3 className="font-cinzel text-lg font-bold text-white flex items-center gap-2">
                <Flame className="h-5 w-5 text-red-500" />
                <span>Add Heroic Chronicle (Admin)</span>
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStory} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Hero Name (English) *</label>
                  <input
                    type="text"
                    required
                    value={newHeroName}
                    onChange={(e) => setNewHeroName(e.target.value)}
                    placeholder="e.g. Alexander Nevsky"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">War / Battle Name *</label>
                  <input
                    type="text"
                    required
                    value={newWarName}
                    onChange={(e) => setNewWarName(e.target.value)}
                    placeholder="e.g. Battle on the Ice (1242)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Epoch / Period *</label>
                  <select
                    value={newEpoch}
                    onChange={(e) => setNewEpoch(e.target.value as WarEpoch)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  >
                    <option value="kievan-rus">Kievan Rus & Medieval (1242–1380)</option>
                    <option value="time-of-troubles">Time of Troubles (1612)</option>
                    <option value="peasant-uprisings">Peasant Uprisings (1670–1775)</option>
                    <option value="napoleonic-1812">Patriotic War of 1812 (Napoleon)</option>
                    <option value="crimean-war">Crimean War (1853–1856)</option>
                    <option value="ww1">World War I (1914–1918)</option>
                    <option value="civil-war">Civil War (1917–1922)</option>
                    <option value="ww2-great-patriotic">Great Patriotic War (WWII 1941–1945)</option>
                    <option value="modern-valour">Modern Valour (Till Today)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Rank / Role</label>
                  <input
                    type="text"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    placeholder="e.g. Commander of Volunteer Regiment"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Dates / Year</label>
                  <input
                    type="text"
                    value={newDates}
                    onChange={(e) => setNewDates(e.target.value)}
                    placeholder="e.g. 5 April 1242"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Battle Location</label>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="e.g. Lake Peipus"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Heroic Action / Sacrifice *</label>
                <textarea
                  required
                  rows={2}
                  value={newHeroAction}
                  onChange={(e) => setNewHeroAction(e.target.value)}
                  placeholder="Summary of the heroic deed, sacrifice, or decisive action..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Full Chronicle / Story *</label>
                <textarea
                  required
                  rows={4}
                  value={newStory}
                  onChange={(e) => setNewStory(e.target.value)}
                  placeholder="Detailed narrative of the battle, conditions, and bravery..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Photo / Emblem (URL or Upload from Device)</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={newImage}
                    onChange={(e) => setNewImage(e.target.value)}
                    placeholder="https://... or upload below"
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer text-xs font-semibold">
                    <Upload className="h-3.5 w-3.5 text-amber-400" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleStoryImageUpload(file, false);
                      }}
                    />
                  </label>
                </div>
                {newImage && (
                  <div className="mt-2 relative w-20 h-20 rounded-lg overflow-hidden border border-slate-700">
                    <img loading="lazy" decoding="async" src={newImage} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-red-600 to-amber-600 px-5 py-2 font-bold text-white shadow-md hover:from-red-500 hover:to-amber-500 cursor-pointer"
                >
                  Publish Chronicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Edit Heroic Story Modal */}
      {isAdmin && editingStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-amber-500/40 bg-[#0c1424] p-6 sm:p-8 shadow-2xl text-slate-200 scrollbar-thin">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <h3 className="font-cinzel text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <Edit3 className="h-5 w-5 text-amber-400" />
                <span>Edit Heroic Chronicle & Photo (Admin)</span>
              </h3>
              <button
                onClick={() => setEditingStory(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditStory} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Hero Name (English) *</label>
                  <input
                    type="text"
                    required
                    value={editingStory.heroName}
                    onChange={(e) => setEditingStory({ ...editingStory, heroName: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Hero Name (Russian)</label>
                  <input
                    type="text"
                    value={editingStory.heroNameRu || ''}
                    onChange={(e) => setEditingStory({ ...editingStory, heroNameRu: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">War / Battle Name (English) *</label>
                  <input
                    type="text"
                    required
                    value={editingStory.warName}
                    onChange={(e) => setEditingStory({ ...editingStory, warName: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">War / Battle Name (Russian)</label>
                  <input
                    type="text"
                    value={editingStory.warNameRu || ''}
                    onChange={(e) => setEditingStory({ ...editingStory, warNameRu: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Epoch / Period *</label>
                  <select
                    value={editingStory.epoch}
                    onChange={(e) => setEditingStory({ ...editingStory, epoch: e.target.value as WarEpoch })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  >
                    <option value="kievan-rus">Kievan Rus & Medieval (1242–1380)</option>
                    <option value="time-of-troubles">Time of Troubles (1612)</option>
                    <option value="peasant-uprisings">Peasant Uprisings (1670–1775)</option>
                    <option value="napoleonic-1812">Patriotic War of 1812 (Napoleon)</option>
                    <option value="crimean-war">Crimean War (1853–1856)</option>
                    <option value="ww1">World War I (1914–1918)</option>
                    <option value="civil-war">Civil War (1917–1922)</option>
                    <option value="ww2-great-patriotic">Great Patriotic War (WWII 1941–1945)</option>
                    <option value="modern-valour">Modern Valour (Till Today)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Rank / Role</label>
                  <input
                    type="text"
                    value={editingStory.roleOrRank}
                    onChange={(e) => setEditingStory({ ...editingStory, roleOrRank: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Dates / Year</label>
                  <input
                    type="text"
                    value={editingStory.dates}
                    onChange={(e) => setEditingStory({ ...editingStory, dates: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Battle Location</label>
                  <input
                    type="text"
                    value={editingStory.location}
                    onChange={(e) => setEditingStory({ ...editingStory, location: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Heroic Action / Sacrifice *</label>
                <textarea
                  required
                  rows={2}
                  value={editingStory.heroAction}
                  onChange={(e) => setEditingStory({ ...editingStory, heroAction: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Full Chronicle / Story *</label>
                <textarea
                  required
                  rows={4}
                  value={editingStory.story}
                  onChange={(e) => setEditingStory({ ...editingStory, story: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              {/* Historical Quotes & Words (Trilingual) */}
              <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-amber-300 font-semibold flex items-center gap-1.5">
                    <Quote className="h-4 w-4 text-amber-400" />
                    <span>Historical Words & Quotes (Trilingual)</span>
                  </label>
                  <span className="text-xs text-slate-400">EN / RU / HI</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 text-xs mb-1">Quote (English)</label>
                    <input
                      type="text"
                      value={editingStory.quote || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, quote: e.target.value })}
                      placeholder="e.g. Great Russia is behind us..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 text-xs mb-1">Quote (Russian - Русский)</label>
                    <input
                      type="text"
                      value={editingStory.quoteRu || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, quoteRu: e.target.value })}
                      placeholder="e.g. Велика Россия, а отступать некуда..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 text-xs mb-1">Quote (Hindi - हिन्दी)</label>
                    <input
                      type="text"
                      value={editingStory.quoteHi || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, quoteHi: e.target.value })}
                      placeholder="e.g. महान रूस हमारे पीछे है..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 text-xs mb-1">Quote Author / Speaker</label>
                    <input
                      type="text"
                      value={editingStory.quoteAuthor || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, quoteAuthor: e.target.value })}
                      placeholder="e.g. Vasily Klochkov"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 text-xs mb-1">Honor Badge / Label</label>
                    <input
                      type="text"
                      value={editingStory.badge || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, badge: e.target.value })}
                      placeholder="e.g. Hero of the Soviet Union"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Story Video Chronicle & Upload */}
              <div className="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-amber-300 font-semibold flex items-center gap-1.5">
                    <Film className="h-4 w-4 text-amber-400" />
                    <span>Story Video Chronicle / Film</span>
                  </label>
                  <span className="text-xs text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                    YouTube or Gallery Video
                  </span>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-slate-400 text-xs mb-1">Video Title</label>
                    <input
                      type="text"
                      value={editingStory.videoTitle || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, videoTitle: e.target.value })}
                      placeholder="e.g. Heroic Stand of the Panfilov Division"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 text-xs mb-1">Video URL or YouTube Link</label>
                    <input
                      type="text"
                      value={editingStory.videoUrl || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, videoUrl: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=... or direct MP4 URL"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white text-xs"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 border-t border-slate-800">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-semibold cursor-pointer shadow transition-all">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload Video from Gallery</span>
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleStoryVideoUpload(file);
                        }}
                      />
                    </label>
                    <span className="text-xs text-slate-400">
                      Upload MP4 / WebM from your phone or PC
                    </span>
                  </div>
                </div>
              </div>

              {/* Photo Editing & Upload */}
              <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4 space-y-3">
                <label className="block text-slate-200 font-semibold">Hero Photo / Memorial Image</label>
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  {editingStory.image && (
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-amber-500/40 shrink-0 shadow">
                      <img loading="lazy" decoding="async" src={editingStory.image} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="flex-1 w-full space-y-2">
                    <input
                      type="text"
                      value={editingStory.image}
                      onChange={(e) => setEditingStory({ ...editingStory, image: e.target.value })}
                      placeholder="Image URL (https://...)"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer transition-colors">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Photo from Device</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleStoryImageUpload(file, true);
                          }}
                        />
                      </label>
                      <span className="text-xs text-slate-400">JPG, PNG, WebP supported</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingStory(null)}
                  className="rounded-xl px-4 py-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingMedia}
                  className="rounded-xl bg-gradient-to-r from-amber-500 to-red-600 px-6 py-2.5 font-bold text-white shadow-lg hover:from-amber-400 hover:to-red-500 cursor-pointer disabled:opacity-50"
                >
                  {isUploadingMedia ? 'Uploading Media...' : 'Save Chronicle Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Edit Victory Quote & Historical Video Modal */}
      {isAdmin && isEditQuoteModalOpen && editingQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-amber-500/40 bg-[#0c1424] p-6 sm:p-8 shadow-2xl text-slate-200 scrollbar-thin">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <h3 className="font-cinzel text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <Quote className="h-5 w-5 text-amber-400" />
                <span>Edit Victory Quote, Translations & Video (Admin)</span>
              </h3>
              <button
                onClick={() => {
                  setIsEditQuoteModalOpen(false);
                  setEditingQuote(null);
                }}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditQuote} className="space-y-4 text-xs">
              {/* Figure Names across languages */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Figure Name (English) *</label>
                  <input
                    type="text"
                    required
                    value={editingQuote.figureName}
                    onChange={(e) => setEditingQuote({ ...editingQuote, figureName: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Figure Name (Russian)</label>
                  <input
                    type="text"
                    value={editingQuote.figureNameRu || ''}
                    onChange={(e) => setEditingQuote({ ...editingQuote, figureNameRu: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Figure Name (Hindi)</label>
                  <input
                    type="text"
                    value={editingQuote.figureNameHi || ''}
                    onChange={(e) => setEditingQuote({ ...editingQuote, figureNameHi: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              {/* Title, War/Epoch & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Title / Military Role</label>
                  <input
                    type="text"
                    value={editingQuote.figureTitle || ''}
                    onChange={(e) => setEditingQuote({ ...editingQuote, figureTitle: e.target.value })}
                    placeholder="e.g. Grand Prince of Novgorod"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">War or Epoch</label>
                  <input
                    type="text"
                    value={editingQuote.warOrEpoch || ''}
                    onChange={(e) => setEditingQuote({ ...editingQuote, warOrEpoch: e.target.value })}
                    placeholder="e.g. Battle on the Ice (1242)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Year / Date</label>
                  <input
                    type="text"
                    value={editingQuote.yearOrDate || ''}
                    onChange={(e) => setEditingQuote({ ...editingQuote, yearOrDate: e.target.value })}
                    placeholder="e.g. 1242 / 1945"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </div>
              </div>

              {/* Quotes in 3 languages */}
              <div>
                <label className="block text-amber-300 font-semibold mb-1">
                  🇬🇧 Victory Quote (English) *
                </label>
                <textarea
                  required
                  rows={2}
                  value={editingQuote.quote}
                  onChange={(e) => setEditingQuote({ ...editingQuote, quote: e.target.value })}
                  placeholder="Inspirational quote in English..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-blue-300 font-semibold mb-1">
                  🇷🇺 Victory Quote (Russian - Русский) *
                </label>
                <textarea
                  required
                  rows={2}
                  value={editingQuote.quoteRu}
                  onChange={(e) => setEditingQuote({ ...editingQuote, quoteRu: e.target.value })}
                  placeholder="Цитата на русском языке..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-orange-300 font-semibold mb-1">
                  🇮🇳 Victory Quote (Hindi - हिन्दी) *
                </label>
                <textarea
                  required
                  rows={2}
                  value={editingQuote.quoteHi}
                  onChange={(e) => setEditingQuote({ ...editingQuote, quoteHi: e.target.value })}
                  placeholder="हिन्दी में विजय उद्धरण..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              {/* Historical Context / Significance */}
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Historical Context & Significance</label>
                <textarea
                  rows={2}
                  value={editingQuote.significance || ''}
                  onChange={(e) => setEditingQuote({ ...editingQuote, significance: e.target.value })}
                  placeholder="The historical impact and moral weight of these immortal words..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white"
                />
              </div>

              {/* Portrait Image & Upload */}
              <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4 space-y-3">
                <label className="block text-slate-200 font-semibold">Hero / Historical Figure Portrait</label>
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  {editingQuote.portraitUrl && (
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-amber-500/40 shrink-0 shadow">
                      <img loading="lazy" decoding="async" src={editingQuote.portraitUrl} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="flex-1 w-full space-y-2">
                    <input
                      type="text"
                      value={editingQuote.portraitUrl || ''}
                      onChange={(e) => setEditingQuote({ ...editingQuote, portraitUrl: e.target.value })}
                      placeholder="Portrait Image URL (https://...)"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer transition-colors">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Portrait from Gallery</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleQuoteMediaUpload(file);
                          }}
                        />
                      </label>
                      <span className="text-xs text-slate-400">JPG, PNG, WebP supported</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Documentary Video Section & Upload */}
              <div className="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-amber-300 font-semibold flex items-center gap-1.5">
                    <Film className="h-4 w-4 text-amber-400" />
                    <span>Historical Documentary Video / Chronicle</span>
                  </label>
                  <span className="text-xs text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                    YouTube or Gallery Video
                  </span>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-slate-400 text-xs mb-1">Video Title</label>
                    <input
                      type="text"
                      value={editingQuote.videoTitle || ''}
                      onChange={(e) => setEditingQuote({ ...editingQuote, videoTitle: e.target.value })}
                      placeholder="e.g. Battle of Moscow 1941 - General Zhukov Historical Film"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 text-xs mb-1">Video URL or YouTube Link</label>
                    <input
                      type="text"
                      value={editingQuote.videoUrl || ''}
                      onChange={(e) => setEditingQuote({ ...editingQuote, videoUrl: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=... or direct MP4 URL"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white text-xs"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 border-t border-slate-800">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-semibold cursor-pointer shadow-md transition-all">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload Video from Gallery</span>
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleQuoteMediaUpload(file);
                        }}
                      />
                    </label>
                    <span className="text-xs text-slate-400">
                      Upload MP4 / WebM directly from your phone or PC gallery
                    </span>
                  </div>

                  {editingQuote.videoUrl && (
                    <div className="mt-2 rounded-xl overflow-hidden border border-slate-800 bg-black max-h-40">
                      {renderVideoPlayer(editingQuote.videoUrl, editingQuote.videoTitle || 'Preview')}
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditQuoteModalOpen(false);
                    setEditingQuote(null);
                  }}
                  className="rounded-xl px-4 py-2 text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingMedia}
                  className="rounded-xl bg-gradient-to-r from-amber-500 to-red-600 px-6 py-2.5 font-bold text-white shadow-lg hover:from-amber-400 hover:to-red-500 cursor-pointer disabled:opacity-50"
                >
                  {isUploadingMedia ? 'Uploading Media...' : 'Save Quote & Video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
