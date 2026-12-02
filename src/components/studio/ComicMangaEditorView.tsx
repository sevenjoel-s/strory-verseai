import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { MANGA_STYLES } from '../../data/catalog';
import { apiFetch } from '../../lib/firebase';
import { capImageForFirestore, makeId, saveComicPage, updateProjectDoc } from '../../lib/firestoreStore';
import type {
  CharacterSheetDoc,
  ComicBubble,
  ComicPageDoc,
  ComicPanel,
  StoryProject,
} from '../../types/storyverse';

interface ComicMangaEditorViewProps {
  project: StoryProject | null;
  comicPages: ComicPageDoc[];
  characters: CharacterSheetDoc[];
  onRefreshProjectData: () => Promise<void>;
  onOpenWizard: () => void;
}

export const ComicMangaEditorView: React.FC<ComicMangaEditorViewProps> = ({
  project,
  comicPages,
  characters,
  onRefreshProjectData,
  onOpenWizard,
}) => {
  const { firebaseUser, account, spendCredits } = useAuth();
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [panels, setPanels] = useState<ComicPanel[]>([]);
  const [layoutType, setLayoutType] = useState<ComicPageDoc['layoutType']>('4-panel');
  const [readingDirection, setReadingDirection] = useState<'ltr' | 'rtl'>('ltr');
  const [mangaStyle, setMangaStyle] = useState('Shonen');
  const [sceneIdea, setSceneIdea] = useState('');
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const sortedPages = [...comicPages].sort((a, b) => a.pageNumber - b.pageNumber);
  const activePage = sortedPages.find((p) => p.id === selectedPageId) || sortedPages[0] || null;

  useEffect(() => {
    if (activePage) {
      setSelectedPageId(activePage.id);
      setPanels(activePage.panels || []);
      setLayoutType(activePage.layoutType);
      setReadingDirection(activePage.readingDirection);
      setSelectedPanelId(activePage.panels?.[0]?.id || null);
    } else if (project) {
      setReadingDirection(project.readingDirection || (project.format === 'manga' ? 'rtl' : 'ltr'));
    }
  }, [activePage?.id, project?.id]);

  if (!project) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
        <h2 className="text-xl font-bold mb-2">No comic or manga project open</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
          Launch a Comic or Manga project in the Creation Wizard first.
        </p>
        <button
          type="button"
          onClick={onOpenWizard}
          className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer"
        >
          Create Comic / Manga
        </button>
      </div>
    );
  }

  const handleCreateNewPage = async (withAi = false) => {
    if (!firebaseUser || !account) return;
    setNotice(null);
    setBusy(true);
    try {
      const nextNum = (sortedPages[sortedPages.length - 1]?.pageNumber || 0) + 1;
      let newPanels: ComicPanel[] = [
        {
          id: makeId('pnl'),
          order: 1,
          colSpan: 1,
          rowSpan: 1,
          borderStyle: 'solid',
          scenePrompt: 'Establishing wide shot of the scene',
          bubbles: [{ id: makeId('bbl'), type: 'caption', speaker: 'Narrator', text: 'Opening scene...', x: 12, y: 12 }],
        },
        {
          id: makeId('pnl'),
          order: 2,
          colSpan: 1,
          rowSpan: 1,
          borderStyle: 'solid',
          scenePrompt: 'Character close-up reaction',
          bubbles: [{ id: makeId('bbl'), type: 'speech', speaker: 'Hero', text: 'Look up ahead!', x: 20, y: 18 }],
        },
      ];

      if (withAi && sceneIdea.trim()) {
        if (account.credits < 2) {
          setNotice('Requires 2 credits for AI page script generation.');
          setBusy(false);
          return;
        }
        const charContext = characters.map((c) => `${c.name}: ${c.appearance || ''}`).join('\n');
        const script = await apiFetch<{ panels: Array<Record<string, unknown>> }>('/api/ai/comic-script', {
          method: 'POST',
          body: JSON.stringify({
            projectTitle: project.title,
            format: project.format === 'manga' ? 'manga' : 'comic',
            genre: project.genre,
            mangaStyle: project.format === 'manga' ? mangaStyle : undefined,
            readingDirection,
            layoutType: layoutType === 'custom' ? '4-panel' : layoutType,
            pageNumber: nextNum,
            sceneIdea,
            characterSummary: charContext,
          }),
        });
        newPanels = (script.panels || []).map((p, idx) => ({
          id: makeId('pnl'),
          order: Number(p.order || idx + 1),
          colSpan: Number(p.colSpan || 1),
          rowSpan: Number(p.rowSpan || 1),
          borderStyle: (['solid', 'bold', 'borderless', 'jagged'].includes(String(p.borderStyle))
            ? p.borderStyle
            : 'solid') as ComicPanel['borderStyle'],
          scenePrompt: String(p.scenePrompt || 'Scene action'),
          cameraAngle: String(p.cameraAngle || 'Medium shot'),
          backgroundDesc: String(p.backgroundDesc || ''),
          bubbles: Array.isArray(p.bubbles)
            ? p.bubbles.map((b: Record<string, unknown>) => ({
                id: makeId('bbl'),
                type: (['speech', 'thought', 'caption', 'sfx'].includes(String(b.type))
                  ? b.type
                  : 'speech') as ComicBubble['type'],
                speaker: String(b.speaker || ''),
                text: String(b.text || ''),
                x: Number(b.x || 15),
                y: Number(b.y || 15),
              }))
            : [],
        }));
        await spendCredits(2, `Scripted comic page ${nextNum}`, 'comic_script', project.id);
      }

      const newId = makeId('cpage');
      await saveComicPage(
        project.id,
        newId,
        {
          ownerId: project.ownerId,
          projectId: project.id,
          pageNumber: nextNum,
          layoutType,
          readingDirection,
          panels: newPanels,
        },
        true
      );
      await onRefreshProjectData();
      setSelectedPageId(newId);
      setSceneIdea('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to create page.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePage = async () => {
    if (!activePage) return;
    setBusy(true);
    setNotice(null);
    try {
      await saveComicPage(
        project.id,
        activePage.id,
        {
          ownerId: activePage.ownerId,
          projectId: project.id,
          pageNumber: activePage.pageNumber,
          layoutType,
          readingDirection,
          panels,
        },
        false
      );
      await updateProjectDoc(project.id, { readingDirection });
      await onRefreshProjectData();
      setNotice('Page layout and dialogue saved.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed saving page.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPanel = () => {
    const nextOrder = panels.length + 1;
    const p: ComicPanel = {
      id: makeId('pnl'),
      order: nextOrder,
      colSpan: 1,
      rowSpan: 1,
      borderStyle: 'solid',
      scenePrompt: 'New panel scene description',
      bubbles: [],
    };
    setPanels([...panels, p]);
    setSelectedPanelId(p.id);
  };

  const handleMovePanel = (panelId: string, dir: -1 | 1) => {
    const idx = panels.findIndex((p) => p.id === panelId);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= panels.length) return;
    const copy = [...panels];
    const tmp = copy[idx];
    copy[idx] = copy[swap];
    copy[swap] = tmp;
    setPanels(copy.map((p, i) => ({ ...p, order: i + 1 })));
  };

  const updatePanel = (panelId: string, patch: Partial<ComicPanel>) => {
    setPanels((prev) => prev.map((p) => (p.id === panelId ? { ...p, ...patch } : p)));
  };

  const handleAddBubble = (panelId: string, type: ComicBubble['type']) => {
    setPanels((prev) =>
      prev.map((p) =>
        p.id === panelId
          ? {
              ...p,
              bubbles: [
                ...p.bubbles,
                {
                  id: makeId('bbl'),
                  type,
                  speaker: type === 'sfx' ? '' : 'Character',
                  text: type === 'sfx' ? 'WHOOSH!' : 'Dialogue text...',
                  x: 15,
                  y: 15 + p.bubbles.length * 18,
                },
              ],
            }
          : p
      )
    );
  };

  const handleGeneratePanelArt = async (panel: ComicPanel) => {
    if (!account || account.credits < 2) {
      setNotice('Requires 2 credits for AI artwork.');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const styleLabel =
        project.format === 'manga' ? `${mangaStyle} black-and-white manga ink` : 'Vibrant modern comic book';
      const charInfo = characters
        .filter((c) => c.approved)
        .map((c) => `${c.name}: ${c.appearance || ''} ${c.clothing || ''}`)
        .join('; ');
      const res = await apiFetch<{ imageDataUrl: string }>('/api/ai/generate-image', {
        method: 'POST',
        body: JSON.stringify({
          prompt: `${panel.scenePrompt}. Background: ${panel.backgroundDesc || 'dynamic setting'}. Angle: ${panel.cameraAngle || 'cinematic'}`,
          style: styleLabel,
          aspectRatio: '1:1',
          characterContext: charInfo || undefined,
        }),
      });
      const capped = capImageForFirestore(res.imageDataUrl, 220_000);
      if (!capped) {
        setNotice('Generated image was generated but exceeded per-panel storage budget; try uploading a compressed image or storing it in Illustrations.');
      } else {
        updatePanel(panel.id, { imageUrl: capped });
      }
      await spendCredits(2, 'Comic panel artwork', 'comic_panel_image', project.id);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to generate panel artwork.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadPanelArt = (panelId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.length > 250_000) {
        setNotice('Please select an image under 180 KB for panel embedding.');
        return;
      }
      updatePanel(panelId, { imageUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleExportComicPdf = async () => {
    setBusy(true);
    try {
      const blob = await apiFetch<Blob>('/api/export/book', {
        method: 'POST',
        body: JSON.stringify({
          format: 'pdf',
          trimSize: 'comic-6.625x10.25',
          project,
          chapters: [],
          comicPages: sortedPages,
        }),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-comic.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Comic PDF export failed.');
    } finally {
      setBusy(false);
    }
  };

  const selectedPanel = panels.find((p) => p.id === selectedPanelId) || panels[0] || null;
  const gridCols = layoutType === '2-panel' ? 1 : layoutType === '9-panel' ? 3 : 2;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {project.format.toUpperCase()} STUDIO · Reading Direction: {readingDirection.toUpperCase()}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{project.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setReadingDirection(readingDirection === 'ltr' ? 'rtl' : 'ltr')}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold cursor-pointer"
          >
            Direction: {readingDirection === 'rtl' ? 'RTL (Manga)' : 'LTR (Comic)'}
          </button>
          <button
            type="button"
            onClick={handleExportComicPdf}
            disabled={busy || sortedPages.length === 0}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> Export Comic PDF
          </button>
          <button
            type="button"
            onClick={handleSavePage}
            disabled={busy || !activePage}
            className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" /> Save Page
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-sm text-amber-600 dark:text-amber-300">
          {notice}
        </div>
      )}

      {/* AI Page Script Generator */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <select
          value={layoutType}
          onChange={(e) => setLayoutType(e.target.value as ComicPageDoc['layoutType'])}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-xs"
        >
          <option value="2-panel">2-Panel Layout</option>
          <option value="3-panel">3-Panel Layout</option>
          <option value="4-panel">4-Panel Layout</option>
          <option value="6-panel">6-Panel Layout</option>
          <option value="9-panel">9-Panel Layout</option>
          <option value="manga-dynamic">Manga Dynamic</option>
        </select>
        {project.format === 'manga' && (
          <select
            value={mangaStyle}
            onChange={(e) => setMangaStyle(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-xs"
          >
            {MANGA_STYLES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
        <input
          value={sceneIdea}
          onChange={(e) => setSceneIdea(e.target.value)}
          placeholder="Describe next comic/manga page action for AI scripting..."
          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => handleCreateNewPage(Boolean(sceneIdea.trim()))}
          className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {sceneIdea.trim() ? 'AI Script New Page (2 cr)' : 'Add Blank Page'}
        </button>
      </div>

      {/* Page Tabs */}
      <div className="flex flex-wrap gap-2">
        {sortedPages.map((pg) => (
          <button
            key={pg.id}
            type="button"
            onClick={() => setSelectedPageId(pg.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              activePage?.id === pg.id
                ? 'bg-[#0066FF] text-white'
                : 'border border-slate-200 dark:border-white/15'
            }`}
          >
            Page {pg.pageNumber}
          </button>
        ))}
      </div>

      {activePage && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Interactive Page Canvas */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950 p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500">
                Page {activePage.pageNumber} Canvas ({readingDirection.toUpperCase()})
              </span>
              <button
                type="button"
                onClick={handleAddPanel}
                className="text-xs font-semibold text-[#0066FF] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Panel
              </button>
            </div>

            <div
              dir={readingDirection}
              className="grid gap-3 bg-white p-3 rounded-xl border border-slate-300"
              style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
            >
              {panels.map((panel, idx) => (
                <div
                  key={panel.id}
                  dir="ltr"
                  onClick={() => setSelectedPanelId(panel.id)}
                  className={`relative min-h-[210px] bg-slate-100 text-slate-900 p-3 flex flex-col justify-between cursor-pointer overflow-hidden ${
                    panel.borderStyle === 'bold'
                      ? 'border-4 border-slate-950'
                      : panel.borderStyle === 'borderless'
                      ? 'border border-dashed border-slate-300'
                      : panel.borderStyle === 'jagged'
                      ? 'border-4 border-double border-slate-950'
                      : 'border-2 border-slate-900'
                  } ${selectedPanel?.id === panel.id ? 'ring-2 ring-[#0066FF]' : ''}`}
                  style={{
                    gridColumn: `span ${Math.min(panel.colSpan || 1, gridCols)}`,
                  }}
                >
                  {panel.imageUrl && (
                    <img
                      src={panel.imageUrl}
                      alt={panel.scenePrompt}
                      className="absolute inset-0 w-full h-full object-cover opacity-90"
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-between text-[11px] font-bold bg-white/85 px-2 py-0.5 rounded">
                    <span>Panel {idx + 1}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMovePanel(panel.id, -1);
                        }}
                        className="p-0.5 hover:text-[#0066FF] cursor-pointer"
                        title="Move earlier"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMovePanel(panel.id, 1);
                        }}
                        className="p-0.5 hover:text-[#0066FF] cursor-pointer"
                        title="Move later"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {!panel.imageUrl && (
                    <p className="relative z-10 text-xs text-slate-600 italic my-2 line-clamp-3">
                      {panel.scenePrompt}
                    </p>
                  )}

                  <div className="relative z-10 space-y-1.5 mt-auto">
                    {panel.bubbles.map((b) => (
                      <div
                        key={b.id}
                        className={`px-2.5 py-1.5 text-xs shadow-sm ${
                          b.type === 'thought'
                            ? 'rounded-2xl border border-dashed border-slate-800 bg-white/95 italic'
                            : b.type === 'caption'
                            ? 'bg-amber-100 border border-amber-700 font-medium'
                            : b.type === 'sfx'
                            ? 'bg-transparent text-rose-600 font-black tracking-wider text-sm uppercase'
                            : 'rounded-xl border-2 border-slate-950 bg-white/95 font-medium'
                        }`}
                      >
                        {b.speaker && b.type !== 'sfx' && (
                          <span className="font-bold mr-1">{b.speaker}:</span>
                        )}
                        {b.text}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Panel Inspector */}
          <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 space-y-4 h-fit">
            {selectedPanel ? (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">Panel {selectedPanel.order} Inspector</h2>
                  <button
                    type="button"
                    onClick={() => setPanels(panels.filter((p) => p.id !== selectedPanel.id))}
                    className="text-rose-500 text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Panel Width</label>
                    <select
                      value={selectedPanel.colSpan}
                      onChange={(e) => updatePanel(selectedPanel.id, { colSpan: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-xs"
                    >
                      <option value={1}>Standard (1 col)</option>
                      <option value={2}>Wide Splash (2 cols)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Border Style</label>
                    <select
                      value={selectedPanel.borderStyle}
                      onChange={(e) =>
                        updatePanel(selectedPanel.id, {
                          borderStyle: e.target.value as ComicPanel['borderStyle'],
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-xs"
                    >
                      <option value="solid">Solid Frame</option>
                      <option value="bold">Bold Action</option>
                      <option value="jagged">Dramatic Double</option>
                      <option value="borderless">Borderless</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">Scene & Art Prompt</label>
                  <textarea
                    rows={3}
                    value={selectedPanel.scenePrompt}
                    onChange={(e) => updatePanel(selectedPanel.id, { scenePrompt: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleGeneratePanelArt(selectedPanel)}
                    className="flex-1 py-2 px-3 rounded-lg sv-gradient-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> AI Artwork
                  </button>
                  <label className="flex-1 py-2 px-3 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" /> Upload Art
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadPanelArt(selectedPanel.id, f);
                      }}
                    />
                  </label>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Bubbles, Captions & SFX</span>
                    <div className="flex gap-1">
                      {(['speech', 'thought', 'caption', 'sfx'] as const).map((bt) => (
                        <button
                          key={bt}
                          type="button"
                          onClick={() => handleAddBubble(selectedPanel.id, bt)}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-white/15 text-[11px] capitalize cursor-pointer hover:border-[#0066FF]"
                        >
                          +{bt}
                        </button>
                      ))}
                    </div>
                  </div>
                  {selectedPanel.bubbles.map((b) => (
                    <div
                      key={b.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold uppercase text-[#0066FF] dark:text-[#00E6FF]">
                          {b.type}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updatePanel(selectedPanel.id, {
                              bubbles: selectedPanel.bubbles.filter((x) => x.id !== b.id),
                            })
                          }
                          className="text-rose-400 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      {b.type !== 'sfx' && (
                        <input
                          value={b.speaker || ''}
                          onChange={(e) =>
                            updatePanel(selectedPanel.id, {
                              bubbles: selectedPanel.bubbles.map((x) =>
                                x.id === b.id ? { ...x, speaker: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Speaker name"
                          className="w-full px-2 py-1 rounded border border-slate-200 dark:border-white/10 bg-transparent text-xs"
                        />
                      )}
                      <input
                        value={b.text}
                        onChange={(e) =>
                          updatePanel(selectedPanel.id, {
                            bubbles: selectedPanel.bubbles.map((x) =>
                              x.id === b.id ? { ...x, text: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Bubble dialogue or SFX..."
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-white/10 bg-transparent text-xs"
                      />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4" /> Select a panel to edit bubbles and artwork.
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
