import React, { useState } from 'react';
import { Download, Headphones, Languages, Loader2, Save, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { SUPPORTED_LANGUAGES, TTS_VOICES } from '../../data/catalog';
import { apiFetch } from '../../lib/firebase';
import { makeId, saveAudiobook, saveChapter } from '../../lib/firestoreStore';
import type {
  AudiobookChapterDoc,
  ChapterDoc,
  CharacterSheetDoc,
  StoryProject,
} from '../../types/storyverse';

interface AudioTranslateViewProps {
  mode: 'audiobooks' | 'translation';
  project: StoryProject | null;
  chapters: ChapterDoc[];
  characters: CharacterSheetDoc[];
  audiobooks: AudiobookChapterDoc[];
  onRefreshProjectData: () => Promise<void>;
  onOpenWizard: () => void;
}

export const AudioTranslateView: React.FC<AudioTranslateViewProps> = ({
  mode,
  project,
  chapters,
  characters,
  audiobooks,
  onRefreshProjectData,
  onOpenWizard,
}) => {
  const { account, spendCredits, notify } = useAuth();
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [voiceName, setVoiceName] = useState<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>('Kore');
  const [narrationStyle, setNarrationStyle] = useState('Warm, expressive literary audiobook narrator');
  const [targetLang, setTargetLang] = useState('Spanish');
  const [preserveNames, setPreserveNames] = useState(true);
  const [adaptCultural, setAdaptCultural] = useState(false);
  const [translatedTitle, setTranslatedTitle] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!project) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
        <h2 className="text-xl font-bold mb-2">Open a project first</h2>
        <button
          type="button"
          onClick={onOpenWizard}
          className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer mt-2"
        >
          Create Project
        </button>
      </div>
    );
  }

  const sorted = [...chapters].sort((a, b) => a.order - b.order);
  const activeChapter = sorted.find((c) => c.id === selectedChapterId) || sorted[0] || null;

  const handleGenerateAudio = async () => {
    if (!activeChapter || !account) return;
    const sourceText = activeChapter.content || activeChapter.summary;
    if (!sourceText) {
      setError('Chapter has no text yet.');
      return;
    }
    if (account.credits < 2) {
      setError('Requires 2 AI credits for audiobook generation.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ audioDataUrl: string }>('/api/ai/generate-audio', {
        method: 'POST',
        body: JSON.stringify({
          text: `${activeChapter.title}. ${sourceText}`,
          voiceName,
          style: narrationStyle,
        }),
      });
      if (res.audioDataUrl.length > 780_000) {
        setError('Audio clip was generated too long for a single Firestore record; shorten text slightly before saving.');
        return;
      }
      await saveAudiobook(project.id, makeId('aud'), {
        ownerId: project.ownerId,
        projectId: project.id,
        chapterId: activeChapter.id,
        chapterTitle: activeChapter.title,
        voiceName,
        style: narrationStyle,
        language: project.language || 'English',
        speed: 1,
        audioDataUrl: res.audioDataUrl,
        status: 'ready',
      });
      await spendCredits(2, `Narrated ${activeChapter.title}`, 'audiobook_tts', project.id);
      await notify('generation', 'Audiobook chapter ready', `Generated audio for "${activeChapter.title}".`);
      await onRefreshProjectData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audiobook generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleMergeAudio = async () => {
    if (audiobooks.length === 0) return;
    setBusy(true);
    try {
      const blob = await apiFetch<Blob>('/api/export/merge-audio', {
        method: 'POST',
        body: JSON.stringify({ audioDataUrls: audiobooks.map((a) => a.audioDataUrl) }),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-audiobook.wav`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Merge failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTranslate = async () => {
    if (!activeChapter || !account) return;
    if (account.credits < 1) {
      setError('Requires 1 AI credit for translation.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ translatedTitle: string; translatedContent: string }>(
        '/api/ai/translate',
        {
          method: 'POST',
          body: JSON.stringify({
            title: activeChapter.title,
            content: activeChapter.content || activeChapter.summary || activeChapter.title,
            targetLanguage: targetLang,
            preserveNames,
            adaptCulturalRefs: adaptCultural,
            characterNames: characters.map((c) => c.name),
          }),
        }
      );
      setTranslatedTitle(res.translatedTitle);
      setTranslatedText(res.translatedContent);
      await spendCredits(1, `Translated ${activeChapter.title} -> ${targetLang}`, 'translation', project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTranslation = async () => {
    if (!activeChapter) return;
    await saveChapter(
      project.id,
      activeChapter.id,
      {
        ...activeChapter,
        translatedLanguage: targetLang,
        translatedTitle,
        translatedContent: translatedText,
      },
      false
    );
    await onRefreshProjectData();
  };

  if (mode === 'translation') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF]">
              Multilingual AI Translation
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight">{project.title} — Side-by-Side Translator</h1>
          </div>
          <Languages className="w-6 h-6 text-[#00E6FF]" />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-sm text-rose-500">
            {error}
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 flex flex-wrap items-center gap-4">
          <select
            value={activeChapter?.id || ''}
            onChange={(e) => {
              setSelectedChapterId(e.target.value);
              const found = sorted.find((c) => c.id === e.target.value);
              setTranslatedTitle(found?.translatedTitle || '');
              setTranslatedText(found?.translatedContent || '');
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
          >
            {sorted.map((c) => (
              <option key={c.id} value={c.id}>
                {c.order}. {c.title}
              </option>
            ))}
          </select>

          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <label className="text-xs inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={preserveNames} onChange={(e) => setPreserveNames(e.target.checked)} />
            Preserve character names
          </label>
          <label className="text-xs inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={adaptCultural} onChange={(e) => setAdaptCultural(e.target.checked)} />
            Adapt cultural references
          </label>

          <button
            type="button"
            disabled={busy || !activeChapter}
            onClick={handleTranslate}
            className="ml-auto px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Translate Chapter (1 cr)
          </button>
        </div>

        {activeChapter && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 space-y-3">
              <div className="text-xs font-bold uppercase text-slate-400">
                Original ({project.language || 'English'})
              </div>
              <h2 className="font-bold text-base">{activeChapter.title}</h2>
              <div className="text-sm leading-relaxed whitespace-pre-wrap max-h-[420px] overflow-y-auto text-slate-700 dark:text-slate-300">
                {activeChapter.content || activeChapter.summary}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-[#0066FF] dark:text-[#00E6FF]">
                  Translation ({targetLang}) — Human Editable
                </span>
                <button
                  type="button"
                  onClick={handleSaveTranslation}
                  className="px-3 py-1.5 rounded-lg bg-[#0066FF] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Save Translation
                </button>
              </div>
              <input
                value={translatedTitle || activeChapter.translatedTitle || ''}
                onChange={(e) => setTranslatedTitle(e.target.value)}
                placeholder="Translated chapter title..."
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent font-bold text-sm"
              />
              <textarea
                rows={14}
                value={translatedText || activeChapter.translatedContent || ''}
                onChange={(e) => setTranslatedText(e.target.value)}
                placeholder="Run Translate Chapter or edit translated prose directly..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm leading-relaxed"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF]">
            AI Audiobook Studio
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight">{project.title} — Narration & Audio</h1>
        </div>
        {audiobooks.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={handleMergeAudio}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 hover:border-[#0066FF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Merge & Download Full Audiobook (.wav)
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-sm text-rose-500">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Chapter to Narrate</label>
            <select
              value={activeChapter?.id || ''}
              onChange={(e) => setSelectedChapterId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
            >
              {sorted.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.order}. {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Narrator Voice</label>
            <select
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value as typeof voiceName)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
            >
              {TTS_VOICES.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} — {v.tone}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Delivery Style</label>
            <input
              value={narrationStyle}
              onChange={(e) => setNarrationStyle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={busy || !activeChapter}
            onClick={handleGenerateAudio}
            className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Headphones className="w-4 h-4" />}
            Generate Chapter Narration (2 cr)
          </button>
        </div>
      </div>

      {/* Audio Tracks */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-3">
        <h2 className="font-bold text-base">Generated Audio Chapters</h2>
        {audiobooks.length === 0 ? (
          <p className="text-sm text-slate-500">
            No narration tracks generated yet. Select a chapter and click Generate Chapter Narration.
          </p>
        ) : (
          <div className="space-y-3">
            {audiobooks.map((track) => (
              <div
                key={track.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="font-bold text-sm">{track.chapterTitle}</div>
                  <div className="text-xs text-slate-500">Voice: {track.voiceName} · {track.style}</div>
                </div>
                <div className="flex items-center gap-3">
                  <audio controls src={track.audioDataUrl} className="h-9" />
                  <a
                    href={track.audioDataUrl}
                    download={`${track.chapterTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.wav`}
                    className="p-2 rounded-lg border border-slate-200 dark:border-white/15"
                    title="Download Chapter Audio"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
