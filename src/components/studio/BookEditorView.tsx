import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  History,
  Loader2,
  Plus,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/firebase';
import {
  makeId,
  removeChapter,
  saveChapter,
  saveVersionSnapshot,
  updateProjectDoc,
} from '../../lib/firestoreStore';
import type {
  ChapterDoc,
  CharacterSheetDoc,
  StoryProject,
  WorldBibleDoc,
} from '../../types/storyverse';

interface BookEditorViewProps {
  project: StoryProject | null;
  chapters: ChapterDoc[];
  characters: CharacterSheetDoc[];
  worlds: WorldBibleDoc[];
  onRefreshProjectData: () => Promise<void>;
  onOpenWizard: () => void;
}

type EditorialAction =
  | 'rewrite'
  | 'expand'
  | 'shorten'
  | 'grammar'
  | 'dialogue'
  | 'tone'
  | 'descriptions'
  | 'summarize'
  | 'continuity'
  | 'titles';

export const BookEditorView: React.FC<BookEditorViewProps> = ({
  project,
  chapters,
  characters,
  worlds,
  onRefreshProjectData,
  onOpenWizard,
}) => {
  const { firebaseUser, account, spendCredits } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [focusedMode, setFocusedMode] = useState(false);
  const [fontStyle, setFontStyle] = useState<'serif' | 'sans' | 'mono'>('serif');
  const [fontSize, setFontSize] = useState<'base' | 'lg' | 'xl'>('base');
  const [align, setAlign] = useState<'left' | 'justify'>('left');
  const [savingState, setSavingState] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<{ action: EditorialAction; text: string } | null>(null);
  const [targetTone, setTargetTone] = useState('Atmospheric and suspenseful');
  const [error, setError] = useState<string | null>(null);

  const sortedChapters = [...chapters].sort((a, b) => a.order - b.order);
  const activeChapter = sortedChapters.find((c) => c.id === selectedId) || sortedChapters[0] || null;

  useEffect(() => {
    if (activeChapter) {
      setSelectedId(activeChapter.id);
      setTitle(activeChapter.title);
      setSummary(activeChapter.summary || '');
      setContent(activeChapter.content || '');
      setUndoStack([]);
      setRedoStack([]);
      setSavingState('saved');
      setAiSuggestion(null);
    }
  }, [activeChapter?.id]);

  if (!project) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
        <h2 className="text-xl font-bold mb-2">No project open in Book Studio</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
          Create a new book or choose an existing project from your library.
        </p>
        <button
          type="button"
          onClick={onOpenWizard}
          className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer"
        >
          Create New Book
        </button>
      </div>
    );
  }

  const updateContentWithHistory = (next: string) => {
    setUndoStack((u) => [...u.slice(-20), content]);
    setRedoStack([]);
    setContent(next);
    setSavingState('dirty');
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, content]);
    setContent(prev);
    setSavingState('dirty');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, content]);
    setContent(next);
    setSavingState('dirty');
  };

  const handleSaveChapter = async (statusOverride?: ChapterDoc['status']) => {
    if (!activeChapter || !firebaseUser) return;
    setSavingState('saving');
    setError(null);
    try {
      const words = content.split(/\s+/).filter(Boolean).length;
      await saveChapter(
        project.id,
        activeChapter.id,
        {
          ownerId: activeChapter.ownerId,
          projectId: project.id,
          order: activeChapter.order,
          title: title.trim() || 'Untitled Chapter',
          summary,
          content,
          wordCount: words,
          status: statusOverride || (content.trim() ? 'draft' : 'planned'),
        },
        false
      );

      const newTotalWords = sortedChapters.reduce(
        (acc, c) => acc + (c.id === activeChapter.id ? words : c.wordCount ?? 0),
        0
      );
      await updateProjectDoc(project.id, {
        wordCount: newTotalWords,
        chapterCount: sortedChapters.length,
      });
      await onRefreshProjectData();
      setSavingState('saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save chapter.');
      setSavingState('dirty');
    }
  };

  const handleAddChapter = async () => {
    if (!firebaseUser) return;
    const newId = makeId('ch');
    const nextOrder = (sortedChapters[sortedChapters.length - 1]?.order || 0) + 1;
    await saveChapter(
      project.id,
      newId,
      {
        ownerId: project.ownerId,
        projectId: project.id,
        order: nextOrder,
        title: `Chapter ${nextOrder}`,
        summary: 'Describe key plot events for this chapter...',
        content: '',
        wordCount: 0,
        status: 'planned',
      },
      true
    );
    await onRefreshProjectData();
    setSelectedId(newId);
  };

  const handleReorder = async (chapter: ChapterDoc, dir: -1 | 1) => {
    const idx = sortedChapters.findIndex((c) => c.id === chapter.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= sortedChapters.length) return;
    const other = sortedChapters[swapIdx];
    await saveChapter(project.id, chapter.id, { ...chapter, order: other.order }, false);
    await saveChapter(project.id, other.id, { ...other, order: chapter.order }, false);
    await onRefreshProjectData();
  };

  const handleDeleteChapter = async (chId: string) => {
    await removeChapter(project.id, chId);
    await onRefreshProjectData();
  };

  const handleGenerateChapter = async () => {
    if (!activeChapter || !account || !firebaseUser) return;
    if (account.credits < 2) {
      setError('Requires 2 AI credits to write a chapter.');
      return;
    }
    setAiBusy(true);
    setError(null);
    try {
      const worldContext = worlds
        .map((w) => `${w.name}: ${w.description || ''}\nMagic/Tech: ${w.magicOrTechSystem || ''}`)
        .join('\n');
      const charContext = characters
        .map((c) => `${c.name} (${c.role || ''}): ${c.appearance || ''} ${c.personality || ''}`)
        .join('\n');
      const idx = sortedChapters.findIndex((c) => c.id === activeChapter.id);
      const prevSummary = idx > 0 ? sortedChapters[idx - 1].summary : undefined;

      const res = await apiFetch<{ content: string; wordCount: number }>('/api/ai/generate-chapter', {
        method: 'POST',
        body: JSON.stringify({
          projectId: project.id,
          projectTitle: project.title,
          genre: project.genre,
          format: project.format,
          writingStyle: project.writingStyle,
          pov: project.pov,
          tone: project.tone,
          language: project.language,
          ageCategory: project.ageCategory,
          worldSummary: worldContext,
          characterSummary: charContext,
          previousChapterSummary: prevSummary,
          chapterTitle: title,
          chapterSummary: summary || title,
          targetWords: project.format === 'childrens' ? 300 : 900,
        }),
      });

      updateContentWithHistory(res.content);
      await saveChapter(
        project.id,
        activeChapter.id,
        {
          ownerId: activeChapter.ownerId,
          projectId: project.id,
          order: activeChapter.order,
          title,
          summary,
          content: res.content,
          wordCount: res.wordCount,
          status: 'draft',
        },
        false
      );
      await spendCredits(2, `Generated ${title}`, 'chapter_generation', project.id);
      await onRefreshProjectData();
      setSavingState('saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chapter generation failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleEditorialTool = async (action: EditorialAction) => {
    if (!content.trim() && action !== 'titles') {
      setError('Write or generate chapter content first.');
      return;
    }
    if (!account || account.credits < 1) {
      setError('Requires 1 AI credit.');
      return;
    }
    setAiBusy(true);
    setError(null);
    try {
      const worldCharContext = [
        worlds.map((w) => `World ${w.name}: ${w.description || ''} ${w.magicOrTechSystem || ''}`).join('\n'),
        characters.map((c) => `Character ${c.name}: ${c.appearance || ''} ${c.personality || ''}`).join('\n'),
      ]
        .filter(Boolean)
        .join('\n');

      const { result } = await apiFetch<{ result: string }>('/api/ai/edit-text', {
        method: 'POST',
        body: JSON.stringify({
          action,
          text: content || summary || title,
          context: worldCharContext,
          targetTone,
          language: project.language,
        }),
      });
      await spendCredits(1, `Editorial ${action} on ${title}`, `editorial_${action}`, project.id);
      setAiSuggestion({ action, text: result });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Editorial action failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!firebaseUser) return;
    const totalWords = sortedChapters.reduce((a, c) => a + (c.wordCount ?? 0), 0);
    const snapshot = sortedChapters
      .map((c) => `## ${c.title}\n${c.content || c.summary || ''}`)
      .join('\n\n')
      .slice(0, 240000);
    await saveVersionSnapshot(project.id, makeId('ver'), {
      ownerId: project.ownerId,
      projectId: project.id,
      label: `Snapshot (${new Date().toLocaleTimeString()})`,
      wordCount: totalWords,
      chaptersCount: sortedChapters.length,
      snapshotText: snapshot,
    });
    await onRefreshProjectData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {project.format.toUpperCase()} · {project.genre} · {project.language || 'English'}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{project.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono-num tabular-nums text-slate-500">
            {savingState === 'saving'
              ? 'Saving...'
              : savingState === 'dirty'
              ? 'Unsaved edits'
              : 'All changes saved'}
          </span>
          <button
            type="button"
            onClick={handleSaveSnapshot}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" /> Snapshot
          </button>
          <button
            type="button"
            onClick={() => setFocusedMode(!focusedMode)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" /> {focusedMode ? 'Exit Focus' : 'Focus Mode'}
          </button>
          <button
            type="button"
            onClick={() => handleSaveChapter()}
            className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Chapter
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-sm text-rose-500">
          {error}
        </div>
      )}

      <div className={`grid grid-cols-1 ${focusedMode ? '' : 'lg:grid-cols-12'} gap-5`}>
        {/* Chapter List */}
        {!focusedMode && (
          <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-4 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Chapters</h2>
              <button
                type="button"
                onClick={handleAddChapter}
                className="text-xs font-semibold text-[#0066FF] dark:text-[#00E6FF] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
              {sortedChapters.map((ch, idx) => (
                <div
                  key={ch.id}
                  className={`p-2.5 rounded-xl border text-xs transition ${
                    activeChapter?.id === ch.id
                      ? 'border-[#0066FF] bg-[#0066FF]/10'
                      : 'border-slate-200 dark:border-white/10 hover:border-[#0066FF]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(ch.id)}
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="font-semibold line-clamp-1">
                      {idx + 1}. {ch.title}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num tabular-nums mt-0.5">
                      {ch.wordCount ?? 0} words · {ch.status}
                    </div>
                  </button>
                  <div className="flex items-center justify-end gap-1 mt-1.5">
                    <button
                      type="button"
                      onClick={() => handleReorder(ch, -1)}
                      className="p-1 text-slate-400 hover:text-white cursor-pointer"
                      title="Move up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorder(ch, 1)}
                      className="p-1 text-slate-400 hover:text-white cursor-pointer"
                      title="Move down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteChapter(ch.id)}
                      className="p-1 text-rose-400 hover:text-rose-500 cursor-pointer"
                      title="Delete chapter"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}

        {/* Main Editor */}
        <div
          className={`${
            focusedMode ? 'max-w-4xl mx-auto w-full' : 'lg:col-span-9'
          } rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 sm:p-6 space-y-4`}
        >
          {activeChapter ? (
            <>
              {/* Formatting & Undo Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={undoStack.length === 0}
                    className="p-2 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                    title="Undo"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    className="p-2 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                    title="Redo"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={fontStyle}
                    onChange={(e) => setFontStyle(e.target.value as 'serif' | 'sans' | 'mono')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-transparent text-xs"
                  >
                    <option value="serif">Book Serif</option>
                    <option value="sans">Modern Sans</option>
                    <option value="mono">Typewriter Mono</option>
                  </select>
                  <select
                    value={fontSize}
                    onChange={(e) => setFontSize(e.target.value as 'base' | 'lg' | 'xl')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-transparent text-xs"
                  >
                    <option value="base">16px</option>
                    <option value="lg">18px</option>
                    <option value="xl">20px</option>
                  </select>
                  <select
                    value={align}
                    onChange={(e) => setAlign(e.target.value as 'left' | 'justify')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-transparent text-xs"
                  >
                    <option value="left">Left Align</option>
                    <option value="justify">Book Justify</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleGenerateChapter}
                    className="px-3.5 py-1.5 rounded-lg sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {content.trim() ? 'Regenerate Chapter' : 'Write Chapter with AI'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveChapter('approved')}
                    className="px-3 py-1.5 rounded-lg border border-emerald-500/40 text-emerald-500 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                </div>
              </div>

              <input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setSavingState('dirty');
                }}
                placeholder="Chapter title"
                className="w-full text-xl font-bold bg-transparent focus:outline-none"
              />

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Chapter Beat Sheet / Summary
                </label>
                <input
                  value={summary}
                  onChange={(e) => {
                    setSummary(e.target.value);
                    setSavingState('dirty');
                  }}
                  placeholder="Key scenes and turning points..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-transparent text-xs"
                />
              </div>

              <textarea
                rows={16}
                value={content}
                onChange={(e) => updateContentWithHistory(e.target.value)}
                placeholder="Click 'Write Chapter with AI' or start writing your manuscript directly here..."
                className={`w-full p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/40 dark:bg-[#0B0F2D]/60 leading-relaxed focus:outline-none focus:border-[#0066FF] ${
                  fontStyle === 'serif' ? 'font-serif-book' : fontStyle === 'mono' ? 'font-mono-num' : ''
                } ${fontSize === 'xl' ? 'text-xl' : fontSize === 'lg' ? 'text-lg' : 'text-base'} ${
                  align === 'justify' ? 'text-justify' : 'text-left'
                }`}
              />

              {/* AI Editorial Tools Bar */}
              <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold inline-flex items-center gap-1.5 text-slate-500">
                    <Wand2 className="w-3.5 h-3.5 text-[#0066FF]" /> AI Editorial & Continuity Tools (1 credit)
                  </span>
                  <input
                    value={targetTone}
                    onChange={(e) => setTargetTone(e.target.value)}
                    placeholder="Tone target (e.g. Poetic, Urgent)"
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-transparent text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['rewrite', 'Rewrite'],
                      ['expand', 'Expand Scene'],
                      ['shorten', 'Shorten'],
                      ['grammar', 'Fix Grammar'],
                      ['dialogue', 'Polish Dialogue'],
                      ['tone', 'Shift Tone'],
                      ['descriptions', 'Add Descriptions'],
                      ['summarize', 'Summarize'],
                      ['continuity', 'Continuity Audit'],
                      ['titles', 'Title Ideas'],
                    ] as Array<[EditorialAction, string]>
                  ).map(([act, label]) => (
                    <button
                      key={act}
                      type="button"
                      disabled={aiBusy}
                      onClick={() => handleEditorialTool(act)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:border-[#0066FF] text-xs font-medium cursor-pointer disabled:opacity-40"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {aiSuggestion && (
                <div className="rounded-xl border border-[#0066FF]/50 bg-[#0066FF]/10 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0066FF] dark:text-[#00E6FF]">
                      AI Editorial Result ({aiSuggestion.action})
                    </span>
                    <div className="flex gap-2">
                      {!['summarize', 'continuity', 'titles'].includes(aiSuggestion.action) && (
                        <button
                          type="button"
                          onClick={() => {
                            updateContentWithHistory(aiSuggestion.text);
                            setAiSuggestion(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#0066FF] text-white text-xs font-semibold cursor-pointer"
                        >
                          Replace Draft
                        </button>
                      )}
                      {aiSuggestion.action === 'summarize' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSummary(aiSuggestion.text);
                            setSavingState('dirty');
                            setAiSuggestion(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#0066FF] text-white text-xs font-semibold cursor-pointer"
                        >
                          Use as Summary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAiSuggestion(null)}
                        className="px-3 py-1 rounded-lg border border-slate-300 dark:border-white/20 text-xs cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                  <div className="text-xs whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                    {aiSuggestion.text}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">Add a chapter to begin writing.</p>
          )}
        </div>
      </div>
    </div>
  );
};
