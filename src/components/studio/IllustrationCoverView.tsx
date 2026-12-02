import React, { useEffect, useState } from 'react';
import { Download, ImagePlus, Loader2, Save, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ART_STYLES } from '../../data/catalog';
import { apiFetch } from '../../lib/firebase';
import {
  capImageForFirestore,
  makeId,
  removeIllustration,
  saveIllustration,
  updateProjectDoc,
} from '../../lib/firestoreStore';
import type {
  CharacterSheetDoc,
  CoverConfig,
  IllustrationDoc,
  StoryProject,
} from '../../types/storyverse';

interface IllustrationCoverViewProps {
  mode: 'illustrations' | 'cover';
  project: StoryProject | null;
  illustrations: IllustrationDoc[];
  characters: CharacterSheetDoc[];
  onRefreshProjectData: () => Promise<void>;
  onOpenWizard: () => void;
}

const DEFAULT_COVER_CONFIG: CoverConfig = {
  backgroundColor: '#0B0F2D',
  accentColor: '#00E6FF',
  textColor: '#FFFFFF',
  fontFamily: 'serif',
  layout: 'classic',
  backBlurb: '',
  spineText: '',
  publisherImprint: 'Story Verse Press',
  dedication: '',
  acknowledgments: '',
  trimSize: '6x9',
  pageCountEstimate: 180,
  paperType: 'cream',
};

export const IllustrationCoverView: React.FC<IllustrationCoverViewProps> = ({
  mode,
  project,
  illustrations,
  characters,
  onRefreshProjectData,
  onOpenWizard,
}) => {
  const { account, spendCredits } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [title, setTitle] = useState('');
  const [style, setStyle] = useState<string>(ART_STYLES[0]);
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '3:4' | '4:3' | '9:16' | '16:9'>('3:4');
  const [category, setCategory] = useState('Chapter Illustration');
  const [refCharId, setRefCharId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coverConfig, setCoverConfig] = useState<CoverConfig>(DEFAULT_COVER_CONFIG);
  const [spineInches, setSpineInches] = useState<number>(0.45);

  useEffect(() => {
    if (project?.coverConfig) {
      setCoverConfig({ ...DEFAULT_COVER_CONFIG, ...project.coverConfig });
    } else if (project) {
      setCoverConfig({
        ...DEFAULT_COVER_CONFIG,
        spineText: project.title,
        backBlurb: project.outline?.slice(0, 400) || project.prompt || '',
      });
    }
  }, [project?.id]);

  useEffect(() => {
    apiFetch<{ spineWidthInches: number }>('/api/export/spine-calc', {
      method: 'POST',
      body: JSON.stringify({
        pageCount: coverConfig.pageCountEstimate,
        paperType: coverConfig.paperType,
      }),
    })
      .then((r) => setSpineInches(r.spineWidthInches))
      .catch(() => {});
  }, [coverConfig.pageCountEstimate, coverConfig.paperType]);

  if (!project) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
        <h2 className="text-xl font-bold mb-2">Open a project to create illustrations or covers</h2>
        <button
          type="button"
          onClick={onOpenWizard}
          className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer mt-2"
        >
          Create New Project
        </button>
      </div>
    );
  }

  const handleGenerateIllustration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !account) return;
    if (account.credits < 2) {
      setError('Requires 2 AI credits to generate artwork.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const refChar = characters.find((c) => c.id === refCharId);
      const charContext = refChar
        ? `${refChar.name}: ${refChar.appearance || ''}, hair: ${refChar.hair || ''}, eyes: ${refChar.eyes || ''}, clothing: ${refChar.clothing || ''}`
        : undefined;

      let refBase64: string | undefined;
      let refMime: string | undefined;
      if (refChar?.referenceImageUrl?.startsWith('data:')) {
        const m = /^data:(image\/[^;]+);base64,(.+)$/.exec(refChar.referenceImageUrl);
        if (m) {
          refMime = m[1];
          refBase64 = m[2];
        }
      }

      const res = await apiFetch<{ imageDataUrl: string }>('/api/ai/generate-image', {
        method: 'POST',
        body: JSON.stringify({
          prompt,
          style,
          aspectRatio,
          characterContext: charContext,
          referenceImageBase64: refBase64,
          referenceMimeType: refMime,
        }),
      });

      const capped = capImageForFirestore(res.imageDataUrl, 400_000) || res.imageDataUrl.slice(0, 400_000);
      await saveIllustration(project.id, makeId('ill'), {
        ownerId: project.ownerId,
        projectId: project.id,
        title: (title || prompt).slice(0, 120),
        prompt,
        style,
        aspectRatio,
        category,
        imageUrl: capped,
        sourceType: 'ai',
      });

      if (mode === 'cover') {
        const coverCapped = capImageForFirestore(res.imageDataUrl, 320_000);
        if (coverCapped) {
          await updateProjectDoc(project.id, { coverImageUrl: coverCapped });
        }
      }

      await spendCredits(2, `Illustration: ${title || category}`, 'illustration_generation', project.id);
      await onRefreshProjectData();
      setPrompt('');
      setTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Illustration generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadArtwork = (file: File, setAsCover = false) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.length > 420_000) {
        setError('Please upload an image smaller than 300 KB (PNG/JPG/WebP).');
        return;
      }
      await saveIllustration(project.id, makeId('ill'), {
        ownerId: project.ownerId,
        projectId: project.id,
        title: file.name.slice(0, 120),
        style: 'Uploaded Reference',
        category: setAsCover ? 'Book Cover' : category,
        imageUrl: dataUrl,
        sourceType: 'uploaded',
      });
      if (setAsCover) {
        await updateProjectDoc(project.id, { coverImageUrl: capImageForFirestore(dataUrl, 320_000) });
      }
      await onRefreshProjectData();
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCoverDesign = async () => {
    setBusy(true);
    try {
      await updateProjectDoc(project.id, { coverConfig });
      await onRefreshProjectData();
      setError(null);
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'cover') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF]">
              Book Cover & Spine Designer
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight">{project.title} — Cover Suite</h1>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveCoverDesign}
            className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save Cover Spec
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-sm text-amber-600 dark:text-amber-300">
            {error}
          </div>
        )}

        {/* Live Back + Spine + Front Spread Preview */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
          <div className="flex items-center justify-between mb-4 text-xs text-slate-500 font-mono-num tabular-nums">
            <span>Full Wrap Cover Preview (Back · Spine · Front)</span>
            <span>
              Trim: {coverConfig.trimSize} · Calculated Spine Width: {spineInches}&quot; ({coverConfig.pageCountEstimate} pp · {coverConfig.paperType})
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-11 gap-2 max-w-4xl mx-auto">
            {/* Back Cover */}
            <div
              className="md:col-span-5 rounded-xl p-6 min-h-[340px] flex flex-col justify-between border border-white/15"
              style={{ backgroundColor: coverConfig.backgroundColor, color: coverConfig.textColor }}
            >
              <p className="text-xs leading-relaxed opacity-90 whitespace-pre-wrap">
                {coverConfig.backBlurb || 'Add your compelling back cover book description...'}
              </p>
              <div className="pt-4 border-t border-white/20 flex items-center justify-between text-[11px] opacity-80">
                <span>{coverConfig.publisherImprint}</span>
                <span>{project.isbn ? `ISBN ${project.isbn}` : 'No ISBN assigned'}</span>
              </div>
            </div>

            {/* Spine */}
            <div
              className="md:col-span-1 rounded-xl py-4 px-2 flex flex-col items-center justify-between border border-white/20"
              style={{ backgroundColor: coverConfig.backgroundColor, color: coverConfig.accentColor }}
            >
              <span className="text-[10px] font-bold uppercase tracking-widest md:[writing-mode:vertical-rl]">
                {coverConfig.spineText || project.title}
              </span>
              <span className="text-[10px] opacity-75">{project.authorName || 'Author'}</span>
            </div>

            {/* Front Cover */}
            <div
              className={`md:col-span-5 rounded-xl p-6 min-h-[340px] relative overflow-hidden flex flex-col justify-between border border-white/15 ${
                coverConfig.fontFamily === 'serif'
                  ? 'font-serif-book'
                  : coverConfig.fontFamily === 'mono'
                  ? 'font-mono-num'
                  : ''
              }`}
              style={{ backgroundColor: coverConfig.backgroundColor, color: coverConfig.textColor }}
            >
              {project.coverImageUrl && (
                <img
                  src={project.coverImageUrl}
                  alt="Front Cover Art"
                  className="absolute inset-0 w-full h-full object-cover opacity-50"
                />
              )}
              <div className="relative z-10 text-center space-y-2 mt-4">
                {project.seriesName && (
                  <div className="text-[11px] uppercase tracking-widest" style={{ color: coverConfig.accentColor }}>
                    {project.seriesName} {project.seriesOrder ? `#${project.seriesOrder}` : ''}
                  </div>
                )}
                <h2 className="text-2xl font-extrabold leading-tight">{project.title}</h2>
                {project.subtitle && <p className="text-xs opacity-90">{project.subtitle}</p>}
              </div>
              <div className="relative z-10 text-center text-sm font-semibold tracking-wide">
                {project.authorName || project.ownerName}
              </div>
            </div>
          </div>
        </div>

        {/* Cover Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4">
            <h3 className="font-bold text-base">Typography, Trim & Spine Settings</h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Background</label>
                <input
                  type="color"
                  value={coverConfig.backgroundColor}
                  onChange={(e) => setCoverConfig({ ...coverConfig, backgroundColor: e.target.value })}
                  className="w-full h-9 rounded cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Accent</label>
                <input
                  type="color"
                  value={coverConfig.accentColor}
                  onChange={(e) => setCoverConfig({ ...coverConfig, accentColor: e.target.value })}
                  className="w-full h-9 rounded cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Text</label>
                <input
                  type="color"
                  value={coverConfig.textColor}
                  onChange={(e) => setCoverConfig({ ...coverConfig, textColor: e.target.value })}
                  className="w-full h-9 rounded cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Trim Size</label>
                <select
                  value={coverConfig.trimSize}
                  onChange={(e) =>
                    setCoverConfig({ ...coverConfig, trimSize: e.target.value as CoverConfig['trimSize'] })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-xs"
                >
                  <option value="6x9">6&quot; x 9&quot;</option>
                  <option value="5.5x8.5">5.5&quot; x 8.5&quot;</option>
                  <option value="5x8">5&quot; x 8&quot;</option>
                  <option value="8.5x11">8.5&quot; x 11&quot;</option>
                  <option value="comic-6.625x10.25">Comic 6.625&quot; x 10.25&quot;</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Est. Pages</label>
                <input
                  type="number"
                  min={24}
                  max={1200}
                  value={coverConfig.pageCountEstimate}
                  onChange={(e) =>
                    setCoverConfig({ ...coverConfig, pageCountEstimate: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent text-xs font-mono-num tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Paper</label>
                <select
                  value={coverConfig.paperType}
                  onChange={(e) =>
                    setCoverConfig({ ...coverConfig, paperType: e.target.value as CoverConfig['paperType'] })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-xs"
                >
                  <option value="cream">Cream (Fiction)</option>
                  <option value="white">White</option>
                  <option value="color">Standard Color</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <label className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" /> Upload Front Cover Art
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadArtwork(f, true);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-3">
            <h3 className="font-bold text-base">Back Cover, Imprint & Front Matter</h3>
            <input
              value={coverConfig.publisherImprint}
              onChange={(e) => setCoverConfig({ ...coverConfig, publisherImprint: e.target.value })}
              placeholder="Publisher imprint name"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent text-xs"
            />
            <textarea
              rows={4}
              value={coverConfig.backBlurb}
              onChange={(e) => setCoverConfig({ ...coverConfig, backBlurb: e.target.value })}
              placeholder="Back cover synopsis blurb..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent text-xs"
            />
            <input
              value={coverConfig.dedication}
              onChange={(e) => setCoverConfig({ ...coverConfig, dedication: e.target.value })}
              placeholder="Dedication line..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent text-xs"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF]">
          AI Illustration Studio
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight">{project.title} — Artwork Gallery</h1>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-sm text-amber-600 dark:text-amber-300">
          {error}
        </div>
      )}

      <form
        onSubmit={handleGenerateIllustration}
        className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Artwork title"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
          />
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
          >
            {ART_STYLES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as '1:1' | '3:4' | '4:3' | '9:16' | '16:9')}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
          >
            <option value="3:4">3:4 Book Portrait</option>
            <option value="1:1">1:1 Square</option>
            <option value="16:9">16:9 Landscape</option>
            <option value="4:3">4:3 Scene</option>
            <option value="9:16">9:16 Vertical</option>
          </select>
          <select
            value={refCharId}
            onChange={(e) => setRefCharId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
          >
            <option value="">No character reference</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                Ref: {c.name}
              </option>
            ))}
          </select>
        </div>

        <textarea
          required
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe the scene, lighting, character action, or world landmark..."
          className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-xs"
            >
              <option>Chapter Illustration</option>
              <option>Book Cover</option>
              <option>Character Pose</option>
              <option>Landscape / Map</option>
              <option>Creature / Prop</option>
              <option>Marketing Graphic</option>
            </select>
            <label className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" /> Upload Custom Art
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadArtwork(f, false);
                }}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate Illustration (2 cr)
          </button>
        </div>
      </form>

      {/* Gallery */}
      {illustrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-10 text-center text-sm text-slate-500">
          No illustrations saved for this project yet. Generate with AI (requires paid Gemini key in Settings &gt; Secrets) or upload your own artwork.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {illustrations.map((ill) => (
            <div
              key={ill.id}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-4 space-y-3"
            >
              <img
                src={ill.imageUrl}
                alt={ill.title}
                className="w-full h-56 object-cover rounded-xl"
              />
              <div>
                <div className="font-bold text-sm truncate">{ill.title}</div>
                <div className="text-xs text-slate-500">
                  {ill.style} · {ill.category || 'Artwork'}
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => updateProjectDoc(project.id, { coverImageUrl: capImageForFirestore(ill.imageUrl, 320_000) }).then(onRefreshProjectData)}
                  className="text-[#0066FF] dark:text-[#00E6FF] font-semibold cursor-pointer"
                >
                  Set as Cover
                </button>
                <div className="flex items-center gap-2">
                  <a
                    href={ill.imageUrl}
                    download={`${ill.title}.png`}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15"
                    title="Download PNG"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => removeIllustration(project.id, ill.id).then(onRefreshProjectData)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-rose-500 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
