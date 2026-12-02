import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  AGE_CATEGORIES,
  BOOK_GENRES,
  CHILDRENS_THEMES,
  COMIC_GENRES,
  EXAMPLE_PROMPTS,
  MANGA_STYLES,
  SUPPORTED_LANGUAGES,
} from '../../data/catalog';
import { apiFetch } from '../../lib/firebase';
import {
  createProjectDoc,
  makeId,
  saveChapter,
  saveCharacter,
  saveComicPage,
  saveWorld,
  updateProjectDoc,
} from '../../lib/firestoreStore';
import type { ProjectFormat, StoryProject } from '../../types/storyverse';
import type { StudioTab } from './StudioShell';

interface ProjectWizardProps {
  initialPrompt?: string;
  initialFormat?: ProjectFormat;
  onCreated: (project: StoryProject, targetTab: StudioTab) => Promise<void>;
}

interface BlueprintResponse {
  blueprint: {
    title: string;
    subtitle: string;
    format: ProjectFormat;
    genre: string;
    targetAudience: string;
    writingStyle: string;
    pov: string;
    tone: string;
    readingLevel: string;
    recommendedChapters: number;
    outline: string;
    world: {
      name: string;
      description: string;
      kingdoms: string;
      cities: string;
      cultures: string;
      history: string;
      magicOrTechSystem: string;
      organizations: string;
      languages: string;
      politicalStructures: string;
      importantEvents: string;
      locations: Array<{ name: string; region: string; description: string }>;
    };
    characters: Array<{
      name: string;
      age: string;
      role: string;
      bio: string;
      personality: string;
      appearance: string;
      hair: string;
      eyes: string;
      skin: string;
      clothing: string;
      accessories: string;
      bodyType: string;
      expressions: string;
      poses: string;
      relationships: string;
      development: string;
    }>;
    chapters: Array<{ order: number; title: string; summary: string }>;
  };
}

export const ProjectWizard: React.FC<ProjectWizardProps> = ({
  initialPrompt = '',
  initialFormat = 'novel',
  onCreated,
}) => {
  const { firebaseUser, account, spendCredits, notify } = useAuth();
  const [prompt, setPrompt] = useState(initialPrompt);
  const [format, setFormat] = useState<ProjectFormat>(initialFormat);
  const [genre, setGenre] = useState(
    initialFormat === 'comic'
      ? 'Superhero'
      : initialFormat === 'childrens'
      ? "Children's Literature"
      : 'Fantasy'
  );
  const [language, setLanguage] = useState('English');
  const [targetChapters, setTargetChapters] = useState(5);
  const [ageCategory, setAgeCategory] = useState('Ages 5–7');
  const [childTheme, setChildTheme] = useState('Friendship');
  const [mangaStyle, setMangaStyle] = useState('Shonen');
  const [readingDirection, setReadingDirection] = useState<'ltr' | 'rtl'>(
    initialFormat === 'manga' ? 'rtl' : 'ltr'
  );
  const [autoWriteFirstChapters, setAutoWriteFirstChapters] = useState(true);
  const [running, setRunning] = useState(false);
  const [stageMessage, setStageMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account) return;
    if (prompt.trim().length < 5) {
      setError('Please describe your story, comic, manga, or children’s book idea.');
      return;
    }

    const creditCost = autoWriteFirstChapters ? 6 : 3;
    if (account.credits < creditCost) {
      setError(`You need ${creditCost} AI credits to run this generation pipeline (current: ${account.credits}).`);
      return;
    }

    setError(null);
    setRunning(true);
    setStageMessage('Planning story bible, cast & chapter structure with Gemini...');

    try {
      const fullPrompt =
        format === 'childrens'
          ? `${prompt} (Age category: ${ageCategory}, Theme: ${childTheme}, Educational & age-safe)`
          : format === 'manga'
          ? `${prompt} (Manga style: ${mangaStyle}, Reading direction: ${readingDirection.toUpperCase()})`
          : prompt;

      const { blueprint } = await apiFetch<BlueprintResponse>('/api/ai/plan-project', {
        method: 'POST',
        body: JSON.stringify({
          prompt: fullPrompt,
          format,
          genre,
          language,
          targetChapters,
          ageCategory: format === 'childrens' ? ageCategory : undefined,
        }),
      });

      const projectId = makeId('proj');
      setStageMessage('Saving project, World Bible, Character Sheets, and Outline to Firestore...');

      const chaptersList = blueprint.chapters?.length
        ? blueprint.chapters
        : Array.from({ length: targetChapters }, (_, idx) => ({
            order: idx + 1,
            title: `Chapter ${idx + 1}`,
            summary: blueprint.outline?.slice(0, 300) || prompt,
          }));

      const newProj = await createProjectDoc(projectId, {
        ownerId: firebaseUser.uid,
        ownerName: account.displayName,
        authorName: account.displayName,
        title: (blueprint.title || 'Untitled Story').slice(0, 200),
        subtitle: (blueprint.subtitle || '').slice(0, 300),
        format,
        genre: blueprint.genre || genre,
        targetAudience: blueprint.targetAudience || (format === 'childrens' ? ageCategory : 'General Readers'),
        writingStyle: blueprint.writingStyle || 'Evocative and cinematic',
        pov: blueprint.pov || 'Third Person Limited',
        tone: blueprint.tone || 'Immersive',
        language,
        readingLevel: blueprint.readingLevel || 'Standard',
        ageCategory: format === 'childrens' ? ageCategory : undefined,
        readingDirection: format === 'manga' ? readingDirection : 'ltr',
        status: autoWriteFirstChapters ? 'generating' : 'draft',
        visibility: 'private',
        prompt: prompt.slice(0, 4000),
        outline: (blueprint.outline || '').slice(0, 24000),
        wordCount: 0,
        chapterCount: chaptersList.length,
        illustrationCount: 0,
        progressStage: 'Blueprint created',
        memberIds: [firebaseUser.uid],
      });

      if (blueprint.world) {
        await saveWorld(
          projectId,
          makeId('world'),
          {
            ownerId: firebaseUser.uid,
            projectId,
            ...blueprint.world,
            name: blueprint.world.name || `${newProj.title} World Bible`,
          },
          true
        );
      }

      const charSummaryLines: string[] = [];
      for (const ch of blueprint.characters || []) {
        charSummaryLines.push(`${ch.name} (${ch.role}): ${ch.appearance}. Personality: ${ch.personality}`);
        await saveCharacter(
          projectId,
          makeId('char'),
          {
            ownerId: firebaseUser.uid,
            projectId,
            ...ch,
            approved: true,
          },
          true
        );
      }

      // If comic or manga, scaffold scripted pages too
      if (format === 'comic' || format === 'manga') {
        const pageCount = Math.min(chaptersList.length, 3);
        for (let p = 0; p < pageCount; p++) {
          setStageMessage(`Scripting ${format} page ${p + 1} of ${pageCount}...`);
          const scriptRes = await apiFetch<{ panels: Array<Record<string, unknown>> }>('/api/ai/comic-script', {
            method: 'POST',
            body: JSON.stringify({
              projectTitle: newProj.title,
              format,
              genre: newProj.genre,
              mangaStyle: format === 'manga' ? mangaStyle : undefined,
              readingDirection,
              layoutType: format === 'manga' ? 'manga-dynamic' : '4-panel',
              pageNumber: p + 1,
              sceneIdea: chaptersList[p]?.summary || prompt,
              characterSummary: charSummaryLines.join('\n'),
            }),
          });

          const normalizedPanels = (scriptRes.panels || []).map((panel, idx) => ({
            id: makeId('pnl'),
            order: Number(panel.order || idx + 1),
            colSpan: Number(panel.colSpan || 1),
            rowSpan: Number(panel.rowSpan || 1),
            borderStyle: (['solid', 'bold', 'borderless', 'jagged'].includes(String(panel.borderStyle))
              ? panel.borderStyle
              : 'solid') as 'solid' | 'bold' | 'borderless' | 'jagged',
            scenePrompt: String(panel.scenePrompt || 'Scene illustration'),
            cameraAngle: String(panel.cameraAngle || 'Medium shot'),
            backgroundDesc: String(panel.backgroundDesc || ''),
            bubbles: Array.isArray(panel.bubbles)
              ? panel.bubbles.map((b: Record<string, unknown>) => ({
                  id: makeId('bbl'),
                  type: (['speech', 'thought', 'caption', 'sfx'].includes(String(b.type))
                    ? b.type
                    : 'speech') as 'speech' | 'thought' | 'caption' | 'sfx',
                  speaker: String(b.speaker || ''),
                  text: String(b.text || ''),
                  x: Number(b.x || 20),
                  y: Number(b.y || 20),
                }))
              : [],
          }));

          await saveComicPage(
            projectId,
            makeId('cpage'),
            {
              ownerId: firebaseUser.uid,
              projectId,
              pageNumber: p + 1,
              layoutType: format === 'manga' ? 'manga-dynamic' : '4-panel',
              readingDirection,
              panels: normalizedPanels,
            },
            true
          );
        }
      }

      // Save planned chapters and optionally generate first 2 chapters sequentially
      let totalWords = 0;
      const worldContext = blueprint.world
        ? `${blueprint.world.name}: ${blueprint.world.description}\nMagic/Tech: ${blueprint.world.magicOrTechSystem}`
        : '';

      for (let i = 0; i < chaptersList.length; i++) {
        const plan = chaptersList[i];
        let content = '';
        let status: 'planned' | 'draft' = 'planned';

        if (autoWriteFirstChapters && format !== 'comic' && format !== 'manga' && i < 2) {
          setStageMessage(`Writing Chapter ${i + 1}: ${plan.title}...`);
          const res = await apiFetch<{ content: string; wordCount: number }>('/api/ai/generate-chapter', {
            method: 'POST',
            body: JSON.stringify({
              projectId,
              projectTitle: newProj.title,
              genre: newProj.genre,
              format,
              writingStyle: newProj.writingStyle,
              pov: newProj.pov,
              tone: newProj.tone,
              language,
              ageCategory: format === 'childrens' ? ageCategory : undefined,
              worldSummary: worldContext,
              characterSummary: charSummaryLines.join('\n'),
              previousChapterSummary: i > 0 ? chaptersList[i - 1].summary : undefined,
              chapterTitle: plan.title,
              chapterSummary: plan.summary,
              targetWords: format === 'childrens' ? 280 : 750,
            }),
          });
          content = res.content;
          totalWords += res.wordCount;
          status = 'draft';
        }

        await saveChapter(
          projectId,
          makeId('ch'),
          {
            ownerId: firebaseUser.uid,
            projectId,
            order: plan.order || i + 1,
            title: plan.title.slice(0, 200),
            summary: plan.summary.slice(0, 3800),
            content,
            wordCount: content ? content.split(/\s+/).filter(Boolean).length : 0,
            status,
          },
          true
        );
      }

      await updateProjectDoc(projectId, {
        status: 'ready',
        wordCount: totalWords,
        progressStage: 'Ready in Studio',
      });

      await spendCredits(creditCost, `Generated blueprint for ${newProj.title}`, 'project_wizard', projectId);
      await notify('generation', 'Project created', `"${newProj.title}" is ready to edit and export.`);

      const destination: StudioTab = format === 'comic' || format === 'manga' ? 'comic' : 'book';
      await onCreated({ ...newProj, status: 'ready', wordCount: totalWords }, destination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Project generation failed.');
    } finally {
      setRunning(false);
    }
  };

  const genreChoices = format === 'comic' || format === 'manga' ? COMIC_GENRES : BOOK_GENRES;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF] mb-1">
          Universal AI Creation Engine
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Turn a single idea into a full book, comic, manga, or storybook
        </h1>
      </div>

      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 sm:p-8 space-y-6"
      >
        {/* Format selector */}
        <div>
          <label className="block text-sm font-semibold mb-2">Project Format</label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {(
              [
                ['novel', 'Book / Novel'],
                ['comic', 'Comic Book'],
                ['manga', 'Manga'],
                ['childrens', "Children's Book"],
                ['illustrated', 'Illustrated Book'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setFormat(val);
                  if (val === 'manga') setReadingDirection('rtl');
                  else setReadingDirection('ltr');
                  if (val === 'childrens') setGenre("Children's Literature");
                  if (val === 'comic') setGenre('Superhero');
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  format === val
                    ? 'border-[#0066FF] bg-[#0066FF]/15 text-[#0066FF] dark:text-[#00E6FF]'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Prompt */}
        <div>
          <label htmlFor="wizard-prompt" className="block text-sm font-semibold mb-2">
            Story Idea & Premise
          </label>
          <textarea
            id="wizard-prompt"
            required
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your world, characters, conflict, or educational goal..."
            className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
          />
          <div className="flex flex-wrap gap-2 mt-2">
            {EXAMPLE_PROMPTS.slice(0, 3).map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setPrompt(ex)}
                className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#0066FF] text-slate-500 dark:text-slate-400 cursor-pointer truncate max-w-xs"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {/* Core Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Genre</label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
            >
              {genreChoices.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {format === 'comic' || format === 'manga' ? 'Initial Chapters / Scenes' : 'Planned Chapters'}
            </label>
            <input
              type="number"
              min={3}
              max={20}
              value={targetChapters}
              onChange={(e) => setTargetChapters(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm font-mono-num tabular-nums"
            />
          </div>
        </div>

        {/* Format-specific controls */}
        {format === 'childrens' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Child Age Bracket</label>
              <select
                value={ageCategory}
                onChange={(e) => setAgeCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
              >
                {AGE_CATEGORIES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Story Theme & Lesson</label>
              <select
                value={childTheme}
                onChange={(e) => setChildTheme(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
              >
                {CHILDRENS_THEMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {format === 'manga' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Manga Demographic / Style</label>
              <select
                value={mangaStyle}
                onChange={(e) => setMangaStyle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
              >
                {MANGA_STYLES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Reading Direction</label>
              <select
                value={readingDirection}
                onChange={(e) => setReadingDirection(e.target.value as 'ltr' | 'rtl')}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
              >
                <option value="rtl">Right-to-Left (Japanese Manga)</option>
                <option value="ltr">Left-to-Right (Western)</option>
              </select>
            </div>
          </div>
        )}

        {format !== 'comic' && format !== 'manga' && (
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={autoWriteFirstChapters}
              onChange={(e) => setAutoWriteFirstChapters(e.target.checked)}
              className="w-4 h-4 accent-[#0066FF]"
            />
            <span>
              Automatically write the first 2 full chapters immediately after planning (6 credits; uncheck for outline-only at 3 credits)
            </span>
          </label>
        )}

        {error && (
          <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-sm text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        {running && (
          <div className="p-4 rounded-xl border border-[#0066FF]/40 bg-[#0066FF]/10 flex items-center gap-3 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#0066FF] dark:text-[#00E6FF] shrink-0" />
            <span>{stageMessage}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500 font-mono-num tabular-nums">
            Available balance: {account?.credits ?? 0} credits
          </span>
          <button
            type="submit"
            disabled={running}
            className="px-6 py-3 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {running ? 'Generating Project...' : 'Build Story Blueprint & Launch'}
          </button>
        </div>
      </form>
    </div>
  );
};
