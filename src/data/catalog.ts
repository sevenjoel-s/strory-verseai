export type PublicRoute =
  | 'home'
  | 'features'
  | 'book-creator'
  | 'comic-creator'
  | 'manga-creator'
  | 'childrens-creator'
  | 'illustration-studio'
  | 'character-creator'
  | 'audiobook-studio'
  | 'marketplace'
  | 'publishing-center'
  | 'pricing'
  | 'about'
  | 'contact'
  | 'help'
  | 'docs'
  | 'signin'
  | 'signup'
  | 'privacy'
  | 'terms';

export const BOOK_GENRES = [
  'Fantasy',
  'Romance',
  'Mystery',
  'Thriller',
  'Horror',
  'Adventure',
  'Science Fiction',
  'Historical Fiction',
  'Drama',
  "Children's Literature",
  'Educational',
  'Self-help',
  'Business',
  'Biography',
  'Poetry',
  'Religious & Inspirational',
  'Cookbooks',
  'Academic & Instructional',
] as const;

export const COMIC_GENRES = [
  'Superhero',
  'Fantasy',
  'Romance',
  'Adventure',
  'Comedy',
  'Horror',
  'Mystery',
  'Science Fiction',
  'Educational Comics',
] as const;

export const MANGA_STYLES = [
  'Shonen',
  'Shojo',
  'Seinen',
  'Josei',
  'Chibi',
  'Fantasy Manga',
  'Modern Manga',
  'Retro Manga',
] as const;

export const ART_STYLES = [
  'Storybook',
  'Comic Book',
  'Manga',
  'Anime',
  'Watercolor',
  'Oil Painting',
  'Digital Art',
  'Realistic',
  'Cartoon',
  'Pencil Sketch',
  '3D Illustration',
  'Pixel Art',
] as const;

export const AGE_CATEGORIES = [
  'Ages 2–4',
  'Ages 5–7',
  'Ages 8–10',
  'Ages 11–13',
  'Young Adult',
] as const;

export const CHILDRENS_THEMES = [
  'Friendship',
  'Animals',
  'Adventure',
  'Learning',
  'Science',
  'Nature',
  'Fantasy',
  'Bedtime Stories',
] as const;

export const SUPPORTED_LANGUAGES = [
  'English',
  'Amharic',
  'Afaan Oromo',
  'Arabic',
  'French',
  'Spanish',
  'German',
  'Chinese',
  'Japanese',
  'Korean',
  'Portuguese',
] as const;

export const TTS_VOICES: Array<{ name: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'; tone: string }> = [
  { name: 'Kore', tone: 'Warm, clear literary narrator' },
  { name: 'Puck', tone: 'Bright, energetic storyteller' },
  { name: 'Charon', tone: 'Deep, grounded dramatic voice' },
  { name: 'Fenrir', tone: 'Bold, epic fantasy narrator' },
  { name: 'Zephyr', tone: 'Calm, gentle bedtime & poetry voice' },
];

export const EXAMPLE_PROMPTS = [
  'Create a fantasy novel about a young girl who discovers an ancient magical kingdom beneath her coastal village.',
  'Create a 20-page children\'s story about friendship between a shy fox and an inventive owl.',
  'Create a superhero comic with 12 illustrated pages set in a solar-powered floating metropolis.',
  'Create a Japanese-inspired manga adventure about sky-pirate cartographers mapping forgotten islands.',
  'Create a science fiction graphic novel about the first botanist aboard a deep-space seed ark.',
  'Create an illustrated educational book exploring how ocean currents shape Earth\'s climate.',
];

export interface StarterTemplate {
  id: string;
  title: string;
  format: 'novel' | 'comic' | 'manga' | 'childrens' | 'illustrated';
  genre: string;
  description: string;
  defaultChapters: number;
  prompt: string;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'tpl_fantasy_novel',
    title: 'Epic Fantasy Novel Trilogy Starter',
    format: 'novel',
    genre: 'Fantasy',
    description: 'Includes magic system lore, protagonist arc, 8-chapter outline, and world-building bible.',
    defaultChapters: 8,
    prompt: 'An apprentice astronomer discovers a broken star-compass that unlocks an exiled sky kingdom.',
  },
  {
    id: 'tpl_childrens_bedtime',
    title: 'Illustrated Bedtime Picture Book (Ages 5–7)',
    format: 'childrens',
    genre: "Children's Literature",
    description: 'Gentle rhythmic spreads with moral lesson, animal friends, and age-safe vocabulary.',
    defaultChapters: 6,
    prompt: 'A little lantern-bug who is afraid of the dark helps a lost hedgehog find home under the silver moon.',
  },
  {
    id: 'tpl_superhero_comic',
    title: '6-Panel Action Comic Issue',
    format: 'comic',
    genre: 'Superhero',
    description: 'Structured multi-panel page scripts with camera angles, speech bubbles, captions, and SFX.',
    defaultChapters: 4,
    prompt: 'A street muralist gains the power to step inside painted worlds to stop a rogue time-thief.',
  },
  {
    id: 'tpl_shonen_manga',
    title: 'Right-to-Left Shonen Manga Volume',
    format: 'manga',
    genre: 'Adventure',
    description: 'Authentic RTL panel ordering, dramatic speed-line SFX cues, and tournament character sheets.',
    defaultChapters: 5,
    prompt: 'A clockmaker\'s apprentice enters the Grand Automaton Trials in a sunken brass citadel.',
  },
  {
    id: 'tpl_scifi_novella',
    title: 'Hard Sci-Fi Deep Space Mystery',
    format: 'novel',
    genre: 'Science Fiction',
    description: 'First-person investigative chapters with technical station bible and cast relationship matrix.',
    defaultChapters: 7,
    prompt: 'A linguist aboard an orbital ice-mining station decodes repeating geometric echoes inside Jupiter\'s rings.',
  },
  {
    id: 'tpl_cookbook_guide',
    title: 'Illustrated Culinary Heritage Book',
    format: 'illustrated',
    genre: 'Cookbooks',
    description: 'Chaptered recipe essays, cultural stories, ingredient breakdowns, and print-ready layout.',
    defaultChapters: 6,
    prompt: 'A journey through spice markets, family stews, and heirloom bread-making traditions across highland villages.',
  },
];

export const PRICING_TIERS = [
  {
    id: 'free',
    name: 'Free Starter',
    audience: 'For exploring your first story',
    monthlyPrice: 0,
    annualPrice: 0,
    credits: '50 starter credits',
    limits: [
      'Up to 3 active projects',
      'AI outline, world bible & chapter writing',
      'Basic comic & manga page scripting',
      'HTML & watermarked PDF preview export',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Creator',
    audience: 'For solo novelists & comic artists',
    monthlyPrice: 19,
    annualPrice: 15,
    credits: '500 monthly credits',
    featured: true,
    limits: [
      'Unlimited projects & version snapshots',
      'Full EPUB 3, clean PDF & DOCX exports',
      'Character consistency sheet tracking',
      'Comic & Manga LTR/RTL panel layout studio',
    ],
  },
  {
    id: 'author',
    name: 'Author Studio',
    audience: 'For multi-book indie publishers',
    monthlyPrice: 39,
    annualPrice: 31,
    credits: '1,500 monthly credits',
    limits: [
      'Print-ready PDF with 0.125" bleed & trim sizes',
      'Audiobook TTS synthesis & WAV chapter merge',
      'Multilingual side-by-side book translation',
      'AI Marketing Studio & KDP launch kit',
    ],
  },
  {
    id: 'publisher',
    name: 'Publisher House',
    audience: 'For editorial teams & studios',
    monthlyPrice: 99,
    annualPrice: 79,
    credits: '5,000 monthly credits',
    limits: [
      'Multi-seat team workspaces & RBAC roles',
      'Inline editorial comments & chapter approvals',
      'Series branding & shared lore across titles',
      'Marketplace storefront & verified sales analytics',
    ],
  },
] as const;

export const FAQ_ITEMS = [
  {
    q: 'How does Story Verse AI generate a full book without losing plot consistency?',
    a: 'Instead of trying to dump an entire novel in one prompt, Story Verse AI runs a staged pipeline: it creates your Story Bible and World Rules first, builds structured Character Sheets, maps a chapter-by-chapter outline, and writes each chapter sequentially with prior context and a continuity checker.',
  },
  {
    q: 'Can I edit every word, comic panel, and illustration myself?',
    a: 'Yes. Every outline, character trait, world rule, chapter paragraph, comic dialogue bubble, and cover setting is directly editable in our rich-text book editor and drag-and-reorder comic studio, with autosave and restorable version snapshots.',
  },
  {
    q: 'Are exported EPUB, PDF, and DOCX files ready for Kindle and print-on-demand?',
    a: 'Our Publishing Center builds real validated EPUB 3 packages (with mimetype, OPF, nav.xhtml, toc.ncx, front matter, and cover art), print-ready PDFs with standard trim sizes and 0.125" bleed, and DOCX manuscripts. You can enter your own legally assigned ISBN and follow our KDP upload checklist.',
  },
  {
    q: 'How does character consistency work across chapters and comic panels?',
    a: 'Each character stores detailed physical traits (hair, eyes, skin, clothing, accessories, proportions) plus approved reference artwork. When generating new illustrations or panels, those character specs and approved reference images are passed to the generation pipeline, alongside quick-correction tools.',
  },
  {
    q: 'Who owns the rights to books and comics I create?',
    a: 'You retain control over your original prompts, edits, and exported manuscripts, subject to the underlying AI provider terms and applicable copyright law. Our Marketplace requires creators to confirm original rights before listing.',
  },
];
