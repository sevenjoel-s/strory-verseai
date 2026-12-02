import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  Headphones,
  Image as ImageIcon,
  Layers,
  Menu,
  Moon,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  EXAMPLE_PROMPTS,
  FAQ_ITEMS,
  PRICING_TIERS,
  STARTER_TEMPLATES,
  type PublicRoute,
} from '../../data/catalog';
import { BrandLogo } from '../BrandLogo';
import { PublicSubpages } from './PublicSubpages';

interface PublicSiteProps {
  onEnterStudio: (initialPrompt?: string, initialFormat?: string) => void;
}

export const PublicSite: React.FC<PublicSiteProps> = ({ onEnterStudio }) => {
  const { firebaseUser, theme, toggleTheme, signInWithGoogle, authError } = useAuth();
  const [route, setRoute] = useState<PublicRoute>('home');
  const [promptInput, setPromptInput] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const navigate = (next: PublicRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCreating = async (customPrompt?: string, customFormat?: string) => {
    const activePrompt = customPrompt ?? promptInput;
    if (firebaseUser) {
      onEnterStudio(activePrompt || undefined, customFormat);
      return;
    }
    try {
      setAuthMessage(null);
      await signInWithGoogle();
      onEnterStudio(activePrompt || undefined, customFormat);
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : 'Please complete Google sign-in.');
    }
  };

  const navItems: Array<{ label: string; route: PublicRoute }> = [
    { label: 'Explore', route: 'features' },
    { label: 'Book Creator', route: 'book-creator' },
    { label: 'Comic Creator', route: 'comic-creator' },
    { label: 'Templates', route: 'marketplace' },
    { label: 'Pricing', route: 'pricing' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B0F2D] dark:bg-[#0B0F2D] dark:text-white overflow-x-hidden">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0B0F2D]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="cursor-pointer shrink-0"
            aria-label="Story Verse AI Home"
          >
            <BrandLogo />
          </button>

          <nav className="hidden lg:flex items-center gap-7">
            {navItems.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                  route === item.route
                    ? 'text-[#0066FF] dark:text-[#00E6FF] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0066FF] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[#0066FF] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {firebaseUser ? (
              <button
                type="button"
                onClick={() => onEnterStudio()}
                className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Studio
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('signin')}
                  className="hidden sm:inline-flex px-3.5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer hover:text-[#0066FF]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCreating()}
                  className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition"
                >
                  Start Creating
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-white/15 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F2D] px-6 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className="block w-full text-left py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('signin')}
              className="block w-full text-left py-2 text-sm font-semibold text-[#0066FF] dark:text-[#00E6FF] cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}
      </header>

      {(authError || authMessage) && (
        <div className="max-w-4xl mx-auto mt-4 px-6">
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
            {authMessage || authError}
          </div>
        </div>
      )}

      <main className="flex-1">
        {route !== 'home' ? (
          <PublicSubpages
            route={route}
            onNavigate={navigate}
            onLaunchWithPrompt={(p, fmt) => handleStartCreating(p, fmt)}
            onSignIn={() => handleStartCreating()}
          />
        ) : (
          <>
            {/* 1. Hero Section */}
            <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-24 border-b border-slate-200/70 dark:border-white/10">
              <div className="max-w-7xl mx-auto px-5 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <div className="lg:col-span-7">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0066FF] dark:text-[#00E6FF] mb-4">
                    CREATE. ILLUSTRATE. INSPIRE.
                  </p>
                  <h1
                    className="font-extrabold tracking-tight leading-[1.05] mb-5"
                    style={{ fontSize: 'clamp(2.4rem, 4.4vw, 3.85rem)' }}
                  >
                    Your Imagination Has No Limits.
                  </h1>
                  <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mb-8">
                    Create beautiful books, comics, manga, and illustrated stories with the power of AI. Write, illustrate, customize, and publish everything in one creative studio.
                  </p>

                  {/* Interactive Prompt Builder */}
                  <div className="rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-[#111740] p-4 sm:p-5 mb-5">
                    <label htmlFor="hero-idea-input" className="sr-only">
                      Describe the book or comic you want to create
                    </label>
                    <textarea
                      id="hero-idea-input"
                      rows={3}
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      placeholder="Describe the book or comic you want to create..."
                      className="w-full bg-transparent text-sm sm:text-base resize-none focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                    <div className="pt-3 mt-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Generates Story Bible · Character Sheets · Chapters · Export-Ready Layout
                      </span>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => navigate('marketplace')}
                          className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:border-[#0066FF]"
                        >
                          Explore Templates
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartCreating()}
                          className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95"
                        >
                          <Sparkles className="w-4 h-4" />
                          Start Creating Free
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Clickable Example Prompts */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Example story prompts
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {EXAMPLE_PROMPTS.map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => setPromptInput(ex)}
                          className="text-left text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#0066FF] dark:hover:border-[#00E6FF] text-slate-600 dark:text-slate-300 transition cursor-pointer truncate"
                          title={ex}
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Product Showcase */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-950 p-3 shadow-2xl">
                    <img
                      src="/assets/aistudio/Story_Verse_AI_Brand_Showcase_08196765.png"
                      alt="Story Verse AI Book and Comic Creation Showcase"
                      className="w-full h-auto rounded-xl object-cover"
                    />
                    <div className="px-3 py-3 flex items-center justify-between text-xs text-slate-300">
                      <span className="font-semibold text-white">STORY VERSE AI</span>
                      <span>IMAGINE. CREATE. SHARE.</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. How It Works */}
            <section className="py-20 border-b border-slate-200/70 dark:border-white/10">
              <div className="max-w-7xl mx-auto px-5 sm:px-6">
                <div className="max-w-2xl mb-12">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-2">
                    End-to-End Pipeline
                  </p>
                  <h2 className="text-3xl font-extrabold tracking-tight">
                    Turn your ideas into amazing books & comics with AI
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[
                    {
                      num: '01.',
                      title: 'Idea to Story Bible',
                      desc: 'Enter your premise. Gemini builds your outline, world rules, magic/tech systems, and target pacing.',
                    },
                    {
                      num: '02.',
                      title: 'Characters & Cast',
                      desc: 'Lock appearance, hair, eyes, clothing, and approved portraits into reusable character consistency sheets.',
                    },
                    {
                      num: '03.',
                      title: 'Write & Panel Studio',
                      desc: 'Generate chapters sequentially, refine prose with 10 AI editorial tools, or compose LTR/RTL comic panels.',
                    },
                    {
                      num: '04.',
                      title: 'Narrate & Publish',
                      desc: 'Synthesize chapter audiobooks, design front/spine/back covers, and export validated EPUB 3, Print PDF & DOCX.',
                    },
                  ].map((step) => (
                    <div
                      key={step.num}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6"
                    >
                      <div className="font-mono-num text-sm font-bold text-[#0066FF] dark:text-[#00E6FF] mb-3">
                        {step.num}
                      </div>
                      <h3 className="text-lg font-bold mb-2">{step.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {step.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 3–9. Creative Studio Modules Bento Grid */}
            <section className="py-20 border-b border-slate-200/70 dark:border-white/10">
              <div className="max-w-7xl mx-auto px-5 sm:px-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#8A2BE2] dark:text-[#FF9800] mb-2">
                      Integrated Creation Studios
                    </p>
                    <h2 className="text-3xl font-extrabold tracking-tight">
                      Eight specialized studios built into one workspace
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('features')}
                    className="text-sm font-semibold text-[#0066FF] dark:text-[#00E6FF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Explore all capabilities <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    {
                      route: 'book-creator' as PublicRoute,
                      icon: <BookOpen className="w-5 h-5 text-[#0066FF]" />,
                      title: 'AI Book Creator',
                      span: 'md:col-span-2',
                      meta: '18 Genres · Rich-Text Editor · Continuity Audit',
                      desc: 'Generate chapter outlines and full prose sequentially while enforcing your saved World Bible rules. Edit, expand, rewrite, shorten, or translate side-by-side.',
                    },
                    {
                      route: 'comic-creator' as PublicRoute,
                      icon: <Layers className="w-5 h-5 text-[#8A2BE2]" />,
                      title: 'AI Comic Creator',
                      span: '',
                      meta: '2–9 Panel Layouts · Speech & SFX Bubbles',
                      desc: 'Draft scene scripts, reorder and resize panels, move speech/thought bubbles, and export crisp Comic PDFs.',
                    },
                    {
                      route: 'manga-creator' as PublicRoute,
                      icon: <Sparkles className="w-5 h-5 text-[#FF9800]" />,
                      title: 'AI Manga Creator',
                      span: '',
                      meta: 'Shonen · Shojo · Seinen · RTL/LTR',
                      desc: 'Switch seamlessly between Japanese Right-to-Left and Left-to-Right reading layouts with black-and-white or full-color prompts.',
                    },
                    {
                      route: 'childrens-creator' as PublicRoute,
                      icon: <BookOpen className="w-5 h-5 text-[#00E6FF]" />,
                      title: "Children's Storybook Creator",
                      span: '',
                      meta: 'Ages 2–4 to Young Adult · Educational',
                      desc: 'Age-tuned vocabulary, moral lessons, friendly animal & adventure themes, plus age-safe content controls.',
                    },
                    {
                      route: 'illustration-studio' as PublicRoute,
                      icon: <ImageIcon className="w-5 h-5 text-[#00E6FF]" />,
                      title: 'AI Illustration & Cover Studio',
                      span: '',
                      meta: '12 Art Styles · Trim & Spine Calculator',
                      desc: 'Craft covers, character portraits, creatures, and chapter scenes with front/spine/back cover layout previews.',
                    },
                    {
                      route: 'character-creator' as PublicRoute,
                      icon: <Users className="w-5 h-5 text-[#8A2BE2]" />,
                      title: 'Character Consistency Builder',
                      span: '',
                      meta: 'Visual Sheets · Reference Locking',
                      desc: 'Store exact hair, eyes, clothing, accessories, relationships, and approved reference artwork across an entire series.',
                    },
                    {
                      route: 'audiobook-studio' as PublicRoute,
                      icon: <Headphones className="w-5 h-5 text-[#0066FF]" />,
                      title: 'AI Audiobook Studio',
                      span: '',
                      meta: '5 Narrator Voices · Chapter Merge WAV',
                      desc: 'Convert chapters into expressive speech audio, preview right in the browser, and merge chapters into one audiobook file.',
                    },
                    {
                      route: 'publishing-center' as PublicRoute,
                      icon: <FileText className="w-5 h-5 text-[#FF9800]" />,
                      title: 'Publishing & Export Center',
                      span: 'md:col-span-2',
                      meta: 'EPUB 3 · Print-Ready PDF · DOCX · ISBN Support',
                      desc: 'Prepare front matter, copyright page, table of contents, manual ISBN metadata, Kindle KDP checklists, and validated EPUB 3 / Print PDF files.',
                    },
                  ].map((mod) => (
                    <div
                      key={mod.title}
                      className={`${mod.span} rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-7 flex flex-col justify-between hover:border-[#0066FF]/60 transition`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/10">
                            {mod.icon}
                          </div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {mod.meta}
                          </span>
                        </div>
                        <h3 className="text-xl font-bold mb-2">{mod.title}</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                          {mod.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(mod.route)}
                        className="text-sm font-semibold text-[#0066FF] dark:text-[#00E6FF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        Explore {mod.title} <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 10. Templates Preview */}
            <section className="py-20 border-b border-slate-200/70 dark:border-white/10">
              <div className="max-w-7xl mx-auto px-5 sm:px-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-2">
                      Templates Marketplace
                    </p>
                    <h2 className="text-3xl font-extrabold tracking-tight">
                      Start from curated story & comic blueprints
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('marketplace')}
                    className="text-sm font-semibold text-[#0066FF] dark:text-[#00E6FF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Browse all templates <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {STARTER_TEMPLATES.slice(0, 3).map((tpl) => (
                    <div
                      key={tpl.id}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                          {tpl.format.toUpperCase()} · {tpl.genre}
                        </div>
                        <h3 className="text-lg font-bold mb-2">{tpl.title}</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
                          {tpl.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartCreating(tpl.prompt, tpl.format)}
                        className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-white/15 hover:border-[#0066FF] text-sm font-semibold cursor-pointer"
                      >
                        Launch Blueprint
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 12. Pricing Overview */}
            <section className="py-20 border-b border-slate-200/70 dark:border-white/10">
              <div className="max-w-7xl mx-auto px-5 sm:px-6">
                <div className="max-w-2xl mb-10">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-2">
                    Monetization & Plans
                  </p>
                  <h2 className="text-3xl font-extrabold tracking-tight mb-3">
                    Scale from your first book to a full publishing imprint
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    All usage limits and credit deductions are enforced server-side. Enterprise custom plans are also available.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {PRICING_TIERS.map((tier) => (
                    <div
                      key={tier.id}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                          {tier.audience}
                        </div>
                        <h3 className="text-lg font-bold mb-3">{tier.name}</h3>
                        <div className="text-3xl font-extrabold mb-1 tabular-nums">
                          ${tier.monthlyPrice}
                          <span className="text-sm font-normal text-slate-500">/mo</span>
                        </div>
                        <div className="text-xs font-semibold text-[#0066FF] dark:text-[#00E6FF] mb-5">
                          {tier.credits}
                        </div>
                        <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 mb-6">
                          {tier.limits.map((l) => (
                            <li key={l} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-[#0066FF] shrink-0 mt-0.5" />
                              <span>{l}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('pricing')}
                        className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-white/15 hover:border-[#0066FF] text-xs font-semibold cursor-pointer"
                      >
                        Compare Plans
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 14. FAQ */}
            <section className="py-20 border-b border-slate-200/70 dark:border-white/10">
              <div className="max-w-4xl mx-auto px-5 sm:px-6">
                <h2 className="text-3xl font-extrabold tracking-tight mb-8">Frequently asked questions</h2>
                <div className="space-y-3">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div
                        key={item.q}
                        className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740]"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                        >
                          <span className="font-semibold text-sm sm:text-base">{item.q}</span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {item.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 15. Final CTA */}
            <section className="py-20">
              <div className="max-w-5xl mx-auto px-5 sm:px-6">
                <div className="rounded-3xl sv-gradient-primary p-10 sm:p-14 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
                  <div className="max-w-xl">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#00E6FF] mb-2">
                      IMAGINE. CREATE. SHARE.
                    </p>
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3">
                      Ready to bring your story world to life?
                    </h2>
                    <p className="text-sm sm:text-base text-blue-100">
                      Sign in with Google to receive 50 starter credits and launch your first book, comic, or manga project.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartCreating()}
                    className="px-6 py-3.5 rounded-xl bg-white text-[#0B0F2D] font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer hover:bg-blue-50 transition"
                  >
                    Start Creating Free
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* 16. Quiet Comprehensive Footer (All 20 Public Pages Linked) */}
      <footer className="border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#080B22] py-14">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 text-sm">
          <div className="lg:col-span-2 space-y-3">
            <BrandLogo />
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
              Story Verse AI is an intelligent creative publishing studio that transforms imagination into written, illustrated, narrated, and publishable books and comics.
            </p>
            <p className="text-xs font-semibold text-[#0066FF] dark:text-[#00E6FF]">
              CREATE. ILLUSTRATE. INSPIRE.
            </p>
          </div>

          <div>
            <h4 className="font-bold mb-3 text-xs uppercase tracking-wider text-slate-500">Creators</h4>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {(
                [
                  ['Features Overview', 'features'],
                  ['AI Book Creator', 'book-creator'],
                  ['AI Comic Creator', 'comic-creator'],
                  ['AI Manga Creator', 'manga-creator'],
                  ["Children's Book Creator", 'childrens-creator'],
                ] as const
              ).map(([label, r]) => (
                <li key={r}>
                  <button type="button" onClick={() => navigate(r)} className="hover:text-[#0066FF] cursor-pointer">
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-bold mb-3 text-xs uppercase tracking-wider text-slate-500">Studios</h4>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {(
                [
                  ['AI Illustration Studio', 'illustration-studio'],
                  ['AI Character Creator', 'character-creator'],
                  ['AI Audiobook Studio', 'audiobook-studio'],
                  ['Templates Marketplace', 'marketplace'],
                  ['Publishing Center', 'publishing-center'],
                ] as const
              ).map(([label, r]) => (
                <li key={r}>
                  <button type="button" onClick={() => navigate(r)} className="hover:text-[#0066FF] cursor-pointer">
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-bold mb-3 text-xs uppercase tracking-wider text-slate-500">Company & Legal</h4>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {(
                [
                  ['Pricing Plans', 'pricing'],
                  ['About Us', 'about'],
                  ['Contact', 'contact'],
                  ['Help Center', 'help'],
                  ['Documentation', 'docs'],
                  ['Sign In / Sign Up', 'signin'],
                  ['Privacy Policy', 'privacy'],
                  ['Terms & Conditions', 'terms'],
                ] as const
              ).map(([label, r]) => (
                <li key={r}>
                  <button type="button" onClick={() => navigate(r)} className="hover:text-[#0066FF] cursor-pointer">
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-5 sm:px-6 mt-10 pt-6 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} Story Verse AI. All rights reserved.</span>
          <span>IMAGINE. CREATE. SHARE.</span>
        </div>
      </footer>
    </div>
  );
};
