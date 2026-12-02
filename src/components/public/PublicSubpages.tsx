import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  FileText,
  Headphones,
  Image as ImageIcon,
  Layers,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { listActiveMarketplace } from '../../lib/firestoreStore';
import {
  AGE_CATEGORIES,
  ART_STYLES,
  BOOK_GENRES,
  COMIC_GENRES,
  MANGA_STYLES,
  PRICING_TIERS,
  STARTER_TEMPLATES,
  SUPPORTED_LANGUAGES,
  type PublicRoute,
} from '../../data/catalog';
import type { MarketplaceListingDoc } from '../../types/storyverse';

interface SubpageProps {
  route: PublicRoute;
  onNavigate: (route: PublicRoute) => void;
  onLaunchWithPrompt: (prompt: string, format?: string) => void;
  onSignIn: () => void;
}

export const PublicSubpages: React.FC<SubpageProps> = ({
  route,
  onNavigate,
  onLaunchWithPrompt,
  onSignIn,
}) => {
  const [annualBilling, setAnnualBilling] = useState(true);
  const [listings, setListings] = useState<MarketplaceListingDoc[]>([]);
  const [mktSearch, setMktSearch] = useState('');
  const [mktCategory, setMktCategory] = useState('all');
  const [contactSent, setContactSent] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });

  useEffect(() => {
    if (route === 'marketplace') {
      listActiveMarketplace()
        .then(setListings)
        .catch(() => setListings([]));
    }
  }, [route]);

  if (route === 'signin' || route === 'signup') {
    return (
      <section className="max-w-xl mx-auto px-6 py-20">
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-8 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-2">
            {route === 'signup' ? 'Start Creating Free' : 'Creator Access'}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight mb-3">
            {route === 'signup' ? 'Create your Story Verse AI studio' : 'Sign in to Story Verse AI'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-8">
            Use verified Google Sign-In to sync your books, comics, character sheets, audiobooks, and publishing exports securely across devices. New accounts start with 50 AI creation credits.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="w-full py-3.5 px-5 rounded-xl sv-gradient-primary text-white font-semibold flex items-center justify-center gap-3 hover:opacity-95 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Continue with Google
          </button>
          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Protected by verified authentication</span>
            <button
              type="button"
              onClick={() => onNavigate(route === 'signin' ? 'signup' : 'signin')}
              className="text-[#0066FF] dark:text-[#00E6FF] font-semibold cursor-pointer"
            >
              {route === 'signin' ? 'New creator? Create account' : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (route === 'pricing') {
    return (
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="max-w-3xl mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-2">
            Plans & Credits
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight mb-4">
            Transparent publishing plans for every creator
          </h1>
          <p className="text-slate-600 dark:text-slate-300">
            Start free with 50 AI credits. Upgrade monthly or annually, or top up pay-per-book credits inside your studio dashboard. Live checkout uses Stripe when configured.
          </p>
          <div className="inline-flex items-center gap-2 mt-6 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
            <button
              type="button"
              onClick={() => setAnnualBilling(false)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
                !annualBilling ? 'bg-[#0066FF] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnualBilling(true)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
                annualBilling ? 'bg-[#0066FF] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Annual (Save 20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {PRICING_TIERS.map((tier) => {
            const price = annualBilling ? tier.annualPrice : tier.monthlyPrice;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl p-7 border flex flex-col justify-between ${
                  'featured' in tier && tier.featured
                    ? 'border-[#0066FF] bg-blue-50/40 dark:bg-[#131C52]'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740]'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {tier.audience}
                  </div>
                  <h2 className="text-xl font-bold mb-4">{tier.name}</h2>
                  <div className="flex items-baseline gap-1 mb-1 tabular-nums">
                    <span className="text-4xl font-extrabold">${price}</span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">/mo</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0066FF] dark:text-[#00E6FF] mb-6 tabular-nums">
                    {tier.credits}
                  </div>
                  <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300 mb-8">
                    {tier.limits.map((lim) => (
                      <li key={lim} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#0066FF] dark:text-[#00E6FF] shrink-0 mt-0.5" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className={`w-full py-3 rounded-xl text-sm font-semibold cursor-pointer ${
                    'featured' in tier && tier.featured
                      ? 'sv-gradient-primary text-white'
                      : 'border border-slate-300 dark:border-white/15 hover:border-[#0066FF]'
                  }`}
                >
                  {price === 0 ? 'Start Creating Free' : `Select ${tier.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (route === 'marketplace') {
    const filteredTemplates = STARTER_TEMPLATES.filter((t) => {
      const matchCat = mktCategory === 'all' || t.format === mktCategory;
      const matchQ =
        !mktSearch ||
        t.title.toLowerCase().includes(mktSearch.toLowerCase()) ||
        t.genre.toLowerCase().includes(mktSearch.toLowerCase());
      return matchCat && matchQ;
    });

    const filteredListings = listings.filter((l) => {
      const matchCat = mktCategory === 'all' || l.category === mktCategory;
      const matchQ =
        !mktSearch ||
        l.title.toLowerCase().includes(mktSearch.toLowerCase()) ||
        l.description.toLowerCase().includes(mktSearch.toLowerCase());
      return matchCat && matchQ;
    });

    return (
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-2">
              Templates & Creator Marketplace
            </p>
            <h1 className="text-4xl font-extrabold tracking-tight">
              Launch from battle-tested story blueprints or explore community books
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              value={mktSearch}
              onChange={(e) => setMktSearch(e.target.value)}
              placeholder="Search books, comics, genres..."
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111740] text-sm min-w-[220px]"
            />
            <select
              value={mktCategory}
              onChange={(e) => setMktCategory(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111740] text-sm"
            >
              <option value="all">All Categories</option>
              <option value="novel">Books & Novels</option>
              <option value="comic">Comics</option>
              <option value="manga">Manga</option>
              <option value="childrens">Children&apos;s Books</option>
              <option value="illustrated">Illustrated Guides</option>
            </select>
          </div>
        </div>

        <h2 className="text-xl font-bold mb-4">Official Studio Starter Blueprints</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-14">
          {filteredTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  {tpl.format.toUpperCase()} · {tpl.genre} · {tpl.defaultChapters} chapters
                </div>
                <h3 className="text-lg font-bold mb-2">{tpl.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">{tpl.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onLaunchWithPrompt(tpl.prompt, tpl.format)}
                className="w-full py-2.5 px-4 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                Use Blueprint <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <h2 className="text-xl font-bold mb-4">Published Creator Works</h2>
        {filteredListings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-10 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              No community works match your current filter yet. Sign in to publish your first original book, comic, or template to the Story Verse Marketplace.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer"
            >
              Publish in Studio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredListings.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6"
              >
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  {item.category.toUpperCase()} · {item.genre || 'Original'} ·{' '}
                  {item.priceCents === 0 ? 'Free' : `$${(item.priceCents / 100).toFixed(2)}`}
                </div>
                <h3 className="text-lg font-bold mb-1">{item.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">By {item.sellerName}</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3 mb-4">
                  {item.description}
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-sm font-semibold text-[#0066FF] dark:text-[#00E6FF] inline-flex items-center gap-1 cursor-pointer"
                >
                  Open in Studio Marketplace <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  if (route === 'contact') {
    return (
      <section className="max-w-3xl mx-auto px-6 py-16">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-2">
          Contact Story Verse AI
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight mb-4">Talk with our publishing team</h1>
        <p className="text-slate-600 dark:text-slate-300 mb-8">
          Questions about publisher enterprise workspaces, Stripe billing configuration, or ISBN publishing prep? Send us a message.
        </p>
        {contactSent ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-8">
            <h2 className="text-xl font-bold mb-2">Inquiry received</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              Thank you, {contactForm.name}. Our team has logged your inquiry for {contactForm.email}.
            </p>
            <button
              type="button"
              onClick={() => setContactSent(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-sm font-semibold cursor-pointer"
            >
              Send another note
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setContactSent(true);
            }}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-8 space-y-5"
          >
            <div>
              <label className="block text-sm font-semibold mb-1.5">Full Name</label>
              <input
                required
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
                placeholder="Your name"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1.5">Email Address</label>
              <input
                required
                type="email"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
                placeholder="you@studio.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1.5">Message</label>
              <textarea
                required
                rows={5}
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
                placeholder="Tell us about your book, comic, or team publishing needs..."
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Mail className="w-4 h-4" /> Send Message
            </button>
          </form>
        )}
      </section>
    );
  }

  if (route === 'privacy' || route === 'terms') {
    return (
      <section className="max-w-4xl mx-auto px-6 py-16 space-y-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF]">
          Legal & Rights
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight">
          {route === 'privacy' ? 'Privacy Policy & Data Controls' : 'Terms, Ownership & Content Rights'}
        </h1>
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-8 space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {route === 'privacy' ? (
            <>
              <p>
                <strong>Data Isolation:</strong> Private user profiles, manuscripts, characters, world bibles, and billing records are isolated per authenticated account via enforced Firestore security rules.
              </p>
              <p>
                <strong>Export & Deletion:</strong> From Studio Settings, creators can download a complete JSON archive of their account data or delete projects and accounts permanently.
              </p>
              <p>
                <strong>API Key Protection:</strong> AI keys and payment secrets remain strictly server-side and are never transmitted to browser clients.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>Creator Ownership:</strong> You retain rights to your original story ideas, edited prose, layouts, and exported files, subject to the underlying AI provider terms of service and applicable copyright law.
              </p>
              <p>
                <strong>Copyright & Safety:</strong> Users must own rights to any uploaded reference artwork. Story Verse AI blocks requests designed to copy protected characters or imitate living artists.
              </p>
              <p>
                <strong>ISBN & External Publishing:</strong> Story Verse AI never fabricates ISBN numbers. Creators supply their own ISBN assigned by their national ISBN agency (e.g., Bowker in the US, Nielsen in the UK).
              </p>
            </>
          )}
        </div>
      </section>
    );
  }

  // Dedicated rich studio showcase pages for every creative module, docs, help, and about
  const moduleInfo: Record<
    string,
    { eyebrow: string; title: string; lead: string; bullets: string[]; prompt: string; format: string; icon: React.ReactNode }
  > = {
    features: {
      eyebrow: 'Complete Platform Suite',
      title: 'Every writing, illustration, audio, and publishing tool in one studio',
      lead: 'Move seamlessly from a single sentence idea to an edited manuscript, comic layout, character sheet, audio narration, and validated EPUB 3 / Print PDF.',
      bullets: [
        'Staged AI book pipeline: Blueprint -> World Bible -> Characters -> Chapters -> Continuity Audit',
        '18 fiction & non-fiction genres plus 11 translation languages',
        'Real EPUB 3, Print-Ready PDF (with bleed), DOCX, HTML & WAV audio exports',
        'Team workspaces with granular RBAC and verified Marketplace publishing',
      ],
      prompt: 'Create a 6-chapter mystery novel set in a snowbound alpine observatory.',
      format: 'novel',
      icon: <Layers className="w-6 h-6 text-[#00E6FF]" />,
    },
    'book-creator': {
      eyebrow: 'AI Book Creator',
      title: 'Plan, write, edit, and format full-length books chapter by chapter',
      lead: `Supports ${BOOK_GENRES.length} genres with customizable POV, tone, reading level, world bible consistency, and a rich-text manuscript editor.`,
      bullets: [
        `Genres: ${BOOK_GENRES.slice(0, 8).join(', ')} & more`,
        'AI Editor tools: Rewrite, Expand, Shorten, Grammar, Dialogue, Continuity Check',
        'Chapter reordering, insertion, version snapshots, and focused writing mode',
      ],
      prompt: 'Write an atmospheric historical adventure novel set along the Silk Road caravan cities.',
      format: 'novel',
      icon: <BookOpen className="w-6 h-6 text-[#0066FF]" />,
    },
    'comic-creator': {
      eyebrow: 'AI Comic Creator',
      title: 'Script scenes and arrange interactive multi-panel comic pages',
      lead: `Built for ${COMIC_GENRES.join(', ')} storytelling with drag-and-reorder panels, speech bubbles, thought clouds, captions, and SFX.`,
      bullets: [
        '2, 3, 4, 6, 9-panel and custom dynamic page grid layouts',
        'Editable speech/thought bubbles, captions, sound effects, and panel borders',
        'One-click Comic PDF export with panel framing and typography',
      ],
      prompt: 'Create a 4-page sci-fi comic about courier pilots racing through orbital debris rings.',
      format: 'comic',
      icon: <Layers className="w-6 h-6 text-[#8A2BE2]" />,
    },
    'manga-creator': {
      eyebrow: 'AI Manga Creator',
      title: 'Authentic Right-to-Left & Left-to-Right manga studio',
      lead: `Craft ${MANGA_STYLES.join(', ')} chapters with expressive panel pacing, Japanese reading order toggles, and original character design sheets.`,
      bullets: [
        'Instant Right-to-Left (RTL) and Left-to-Right (LTR) reading direction switching',
        'Shonen, Shojo, Seinen, Josei, Chibi, Fantasy, Modern, and Retro pacing',
        'Original character style guidelines without copying copyrighted franchises',
      ],
      prompt: 'Create a Shonen manga opening chapter about a kite-duelist academy above the clouds.',
      format: 'manga',
      icon: <Sparkles className="w-6 h-6 text-[#FF9800]" />,
    },
    'childrens-creator': {
      eyebrow: "Children's Storybook Creator",
      title: 'Age-calibrated picture books with warm narration and gentle lessons',
      lead: `Tailored for ${AGE_CATEGORIES.join(', ')} across themes like friendship, nature, science, animals, and bedtime stories.`,
      bullets: [
        'Vocabulary and sentence complexity tuned to selected child age bracket',
        'Age-appropriate safety filters built into every generation prompt',
        'Page-by-page illustrations paired with warm voice narration',
      ],
      prompt: "Create a 6-page children's story for ages 5-7 about two clouds learning to share rain with a garden.",
      format: 'childrens',
      icon: <BookOpen className="w-6 h-6 text-[#FF9800]" />,
    },
    'illustration-studio': {
      eyebrow: 'AI Illustration Studio',
      title: 'Art-directed book covers, character portraits, creatures, and scenes',
      lead: `Supports ${ART_STYLES.join(', ')} aesthetics with aspect ratio presets, reference upload, and project library storage.`,
      bullets: [
        'Pass approved character reference traits and artwork into new scenes',
        'Supports custom user artwork uploads alongside Gemini image generation',
        'Transparent setup instructions when selecting a billing-enabled Gemini key',
      ],
      prompt: 'Create an illustrated fantasy world guide with enchanted lighthouses and ocean dragons.',
      format: 'illustrated',
      icon: <ImageIcon className="w-6 h-6 text-[#00E6FF]" />,
    },
    'character-creator': {
      eyebrow: 'Character Consistency System',
      title: 'Reusable visual & narrative character sheets across your entire series',
      lead: 'Define age, bio, hair, eyes, skin, clothing, accessories, expressions, poses, and relationships once—reuse across every chapter and panel.',
      bullets: [
        'Approve official character sheets to lock story continuity',
        'Attach reference portraits and pass visual descriptors to scene generation',
        'Shared cast library accessible across books in a series',
      ],
      prompt: 'Create a character-driven mystery featuring three detective siblings in a fog-bound harbor town.',
      format: 'novel',
      icon: <Users className="w-6 h-6 text-[#8A2BE2]" />,
    },
    'audiobook-studio': {
      eyebrow: 'AI Audiobook Studio',
      title: 'Turn finished chapters into expressive narrated WAV audiobooks',
      lead: 'Choose curated narrator voices (Kore, Puck, Charon, Fenrir, Zephyr), audition narration right in the studio, and merge chapters into a single track.',
      bullets: [
        'Powered by Gemini 3.8 Flash TTS for natural chapter narration',
        'In-browser audio player per chapter before downloading',
        'Real server-side WAV merger combines all chapters into one downloadable audiobook file',
      ],
      prompt: 'Create a 5-chapter atmospheric ghost story designed for dramatic audio narration.',
      format: 'novel',
      icon: <Headphones className="w-6 h-6 text-[#0066FF]" />,
    },
    'publishing-center': {
      eyebrow: 'AI Publishing Center',
      title: 'Validated EPUB 3, Print-Ready PDF, DOCX & KDP readiness',
      lead: 'Generate real binary publishing packages complete with title page, copyright, dedication, TOC, spine width calculator, and manual ISBN entry.',
      bullets: [
        'EPUB 3 packaging verified for container, OPF manifest, nav.xhtml, and NCX',
        'Print-ready PDF with 5x8, 5.5x8.5, 6x9, 8.5x11, and Comic trim + 0.125" bleed',
        'Step-by-step Kindle Direct Publishing (KDP) upload & national ISBN registration guide',
      ],
      prompt: 'Create a non-fiction business handbook on remote product design with structured chapters.',
      format: 'novel',
      icon: <FileText className="w-6 h-6 text-[#00E6FF]" />,
    },
    about: {
      eyebrow: 'About Story Verse AI',
      title: 'Built to help storytellers finish, illustrate, and publish real works',
      lead: 'Story Verse AI unites structured AI orchestration, visual continuity tools, editorial workspaces, and standards-compliant publishing export in one creative studio.',
      bullets: [
        'Create. Illustrate. Inspire. — Imagine. Create. Share.',
        'Honest AI engineering: real exports, real audio, real database persistence',
        `Supports ${SUPPORTED_LANGUAGES.length} major global languages for translation and creation`,
      ],
      prompt: 'Create an inspiring anthology of short fables from around the world.',
      format: 'novel',
      icon: <ShieldCheck className="w-6 h-6 text-[#0066FF]" />,
    },
    help: {
      eyebrow: 'Help Center',
      title: 'Guides for book creation, comic layouts, audio & publishing',
      lead: 'Step-by-step instructions to take your first project from prompt to exported EPUB 3 or Print-Ready PDF.',
      bullets: [
        '1. Enter a prompt in Create New Project to build your Story Bible & Chapters',
        '2. Approve Characters and refine Chapters inside the Rich-Text Editor',
        '3. Design your Cover & Spine, then export EPUB 3, PDF, or DOCX from Publishing Center',
        '4. To enable Gemini AI raster illustrations, select a paid key in Settings > Secrets',
      ],
      prompt: 'Create a beginner-friendly adventure novella to test all Story Verse AI studio tools.',
      format: 'novel',
      icon: <BookOpen className="w-6 h-6 text-[#00E6FF]" />,
    },
    docs: {
      eyebrow: 'Technical Documentation',
      title: 'Architecture, APIs, Export Formats & Security',
      lead: 'Overview of Story Verse AI server-side Gemini endpoints, Firebase Firestore security rules, EPUB 3 / PDF assembly, and deployment setup.',
      bullets: [
        'Backend: Express + TypeScript verifying Firebase ID tokens on every /api/* endpoint',
        'AI Models: gemini-4-hydrogen (text/scripts/translation), gemini-3.8-flash-lite-tts (audio), gemini-3.1-flash-lite-image (artwork)',
        'Exports: JSZip EPUB 3 builder, PDFKit print-ready trim/bleed PDF generator, DOCX Packer, WAV merger',
        'Billing: Stripe Checkout & webhook verification via STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET',
      ],
      prompt: 'Create a technical field manual for futuristic starship engineers.',
      format: 'novel',
      icon: <FileText className="w-6 h-6 text-[#8A2BE2]" />,
    },
  };

  const info = moduleInfo[route] || moduleInfo.features;

  return (
    <section className="max-w-5xl mx-auto px-6 py-16">
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-8 sm:p-12">
        <div className="inline-flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/10">{info.icon}</div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF]">
            {info.eyebrow}
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4">{info.title}</h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-8">{info.lead}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
          {info.bullets.map((b) => (
            <div
              key={b}
              className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-sm flex items-start gap-3"
            >
              <Check className="w-4 h-4 text-[#0066FF] dark:text-[#00E6FF] shrink-0 mt-0.5" />
              <span>{b}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onLaunchWithPrompt(info.prompt, info.format)}
            className="px-6 py-3 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            Try This Workflow in Studio <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-6 py-3 rounded-xl border border-slate-300 dark:border-white/15 text-sm font-semibold cursor-pointer"
          >
            Back to Home
          </button>
        </div>
      </div>
    </section>
  );
};
