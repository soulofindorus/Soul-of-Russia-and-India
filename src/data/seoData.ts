// Page titles and descriptions for each section. Used by the app (browser tab title
// and meta tags) and at build time (vite.config.ts) to write a separate HTML page per
// section, so search engines and link previews see the right text for each address.
// Keep this file free of imports so vite.config.ts can load it.

export type SeoLang = 'en' | 'ru' | 'hi';

export interface SeoEntry {
  title: Record<SeoLang, string>;
  description: Record<SeoLang, string>;
}

const SITE = {
  en: 'Soul of Russia and India',
  ru: 'Душа России и Индии',
  hi: 'भारत और रूस की आत्मा',
};

export const SEO_PAGES: Record<string, SeoEntry> = {
  home: {
    title: {
      en: 'Soul of Russia and India | Learn Russian, Heritage & Culture',
      ru: 'Душа России и Индии | Русский язык, наследие и культура',
      hi: 'भारत और रूस की आत्मा | रूसी भाषा, विरासत और संस्कृति',
    },
    description: {
      en: 'A cultural and educational bridge between Russia and India: a Russian language school from Pre-A1 to B2, heritage maps, archaeology, literature and youth opportunities.',
      ru: 'Культурный и образовательный мост между Россией и Индией: школа русского языка от Pre-A1 до B2, карты наследия, археология, литература и возможности для молодёжи.',
      hi: 'रूस और भारत के बीच सांस्कृतिक और शैक्षिक सेतु: Pre-A1 से B2 तक रूसी भाषा विद्यालय, विरासत मानचित्र, पुरातत्व, साहित्य और युवाओं के लिए अवसर।',
    },
  },
  heritage: {
    title: { en: 'Heritage Map of Russia and India', ru: 'Карта наследия России и Индии', hi: 'रूस और भारत का विरासत मानचित्र' },
    description: {
      en: 'Explore regions of Russia and India on an interactive map: capitals, heritage sites, culture and stories.',
      ru: 'Исследуйте регионы России и Индии на интерактивной карте: столицы, памятники наследия, культура и истории.',
      hi: 'इंटरैक्टिव मानचित्र पर रूस और भारत के क्षेत्रों को जानें: राजधानियाँ, विरासत स्थल, संस्कृति और कहानियाँ।',
    },
  },
  archaeology: {
    title: { en: 'Archaeology of Russia and India', ru: 'Археология России и Индии', hi: 'रूस और भारत का पुरातत्व' },
    description: {
      en: 'Ancient sites from Bhimbetka and Lothal to Denisova Cave and Arkaim, on satellite and topographic maps.',
      ru: 'Древние памятники от Бхимбетки и Лотхала до Денисовой пещеры и Аркаима на спутниковых и топографических картах.',
      hi: 'भीमबेटका और लोथल से लेकर डेनिसोवा गुफा और अरकाइम तक प्राचीन स्थल, उपग्रह और स्थलाकृतिक मानचित्रों पर।',
    },
  },
  victory: {
    title: { en: 'Memory of Victory', ru: 'Память Победы', hi: 'विजय की स्मृति' },
    description: {
      en: 'Stories, quotes and documentaries in memory of the Great Patriotic War and India’s contribution.',
      ru: 'Истории, цитаты и документальные фильмы в память о Великой Отечественной войне и вкладе Индии.',
      hi: 'महान देशभक्तिपूर्ण युद्ध और भारत के योगदान की स्मृति में कहानियाँ, उद्धरण और वृत्तचित्र।',
    },
  },
  articles: {
    title: { en: 'Articles & News', ru: 'Статьи и новости', hi: 'लेख और समाचार' },
    description: {
      en: 'Articles and news on Russia–India culture, language, history and youth exchange, in English, Russian and Hindi.',
      ru: 'Статьи о культуре, языке, истории России и Индии и молодёжных обменах.',
      hi: 'रूस–भारत संस्कृति, भाषा, इतिहास और युवा आदान-प्रदान पर लेख।',
    },
  },
  language: {
    title: {
      en: 'Learn Russian Online | School of Foreign Languages',
      ru: 'Русский язык онлайн | Школа иностранных языков',
      hi: 'ऑनलाइन रूसी सीखें | विदेशी भाषा विद्यालय',
    },
    description: {
      en: 'Free Russian lessons for Indian learners from the alphabet (Pre-A1) to B2, with grammar, vocabulary, reading library, tests and a student dashboard.',
      ru: 'Бесплатные уроки русского языка для индийских учащихся от алфавита (Pre-A1) до B2: грамматика, лексика, библиотека, тесты и личный кабинет.',
      hi: 'भारतीय शिक्षार्थियों के लिए वर्णमाला (Pre-A1) से B2 तक निःशुल्क रूसी पाठ: व्याकरण, शब्दावली, पठन पुस्तकालय, परीक्षाएँ और छात्र डैशबोर्ड।',
    },
  },
  opportunities: {
    title: { en: 'Opportunities: Scholarships, Contests & Fellowships', ru: 'Возможности: стипендии, конкурсы и стажировки', hi: 'अवसर: छात्रवृत्ति, प्रतियोगिताएँ और फ़ेलोशिप' },
    description: {
      en: 'Scholarships, competitions, fellowships and internships connecting students in Russia and India.',
      ru: 'Стипендии, конкурсы, стажировки и программы, связывающие студентов России и Индии.',
      hi: 'रूस और भारत के छात्रों को जोड़ने वाली छात्रवृत्तियाँ, प्रतियोगिताएँ, फ़ेलोशिप और इंटर्नशिप।',
    },
  },
  connections: {
    title: { en: 'Cultural Connections between Russia and India', ru: 'Культурные связи России и Индии', hi: 'रूस और भारत के सांस्कृतिक संबंध' },
    description: {
      en: 'Shared traditions, festivals and history linking Russia and India.',
      ru: 'Общие традиции, праздники и история, связывающие Россию и Индию.',
      hi: 'रूस और भारत को जोड़ने वाली साझा परंपराएँ, त्योहार और इतिहास।',
    },
  },
  literature: {
    title: { en: 'Russian Literature for Indian Readers', ru: 'Русская литература для индийских читателей', hi: 'भारतीय पाठकों के लिए रूसी साहित्य' },
    description: {
      en: 'Pushkin, Tolstoy, Dostoevsky, Chekhov and more, with their links to India.',
      ru: 'Пушкин, Толстой, Достоевский, Чехов и другие, и их связи с Индией.',
      hi: 'पुश्किन, टॉलस्टॉय, दोस्तोयेव्स्की, चेखव और अन्य, तथा भारत से उनके संबंध।',
    },
  },
  games: {
    title: { en: 'Cultural Quizzes & Games', ru: 'Культурные викторины и игры', hi: 'सांस्कृतिक प्रश्नोत्तरी और खेल' },
    description: {
      en: 'Quizzes and word games about Russian and Indian culture, geography and language.',
      ru: 'Викторины и словесные игры о культуре, географии и языке России и Индии.',
      hi: 'रूसी और भारतीय संस्कृति, भूगोल और भाषा पर प्रश्नोत्तरी और शब्द खेल।',
    },
  },
  achievements: {
    title: { en: 'Achievements & Awards', ru: 'Достижения и награды', hi: 'उपलब्धियाँ और पुरस्कार' },
    description: {
      en: 'Awards, certificates and media, including the International Eurasia Prize 2026.',
      ru: 'Награды, сертификаты и медиа, включая Международную премию «Евразия» 2026.',
      hi: 'पुरस्कार, प्रमाणपत्र और मीडिया, जिसमें अंतरराष्ट्रीय यूरेशिया पुरस्कार 2026 शामिल है।',
    },
  },
  about: {
    title: { en: 'About the Project & Team', ru: 'О проекте и команде', hi: 'परियोजना और टीम के बारे में' },
    description: {
      en: 'Who we are, our mission, and how to contact or partner with Soul of Russia and India.',
      ru: 'Кто мы, наша миссия и как связаться с проектом «Душа России и Индии».',
      hi: 'हम कौन हैं, हमारा उद्देश्य, और भारत और रूस की आत्मा से संपर्क या साझेदारी कैसे करें।',
    },
  },
};

export function getSeoTitle(section: string, lang: SeoLang): string {
  const entry = SEO_PAGES[section] || SEO_PAGES.home;
  return section === 'home' ? entry.title[lang] : `${entry.title[lang]} | ${SITE[lang]}`;
}

export function getSeoDescription(section: string, lang: SeoLang): string {
  return (SEO_PAGES[section] || SEO_PAGES.home).description[lang];
}
