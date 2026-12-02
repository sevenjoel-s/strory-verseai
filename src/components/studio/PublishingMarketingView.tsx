import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clipboard,
  Download,
  FileText,
  Loader2,
  Megaphone,
  Save,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { SUPPORTED_LANGUAGES } from '../../data/catalog';
import { apiFetch, auth } from '../../lib/firebase';
import {
  makeId,
  saveExportLog,
  saveMarketingAsset,
  updateProjectDoc,
} from '../../lib/firestoreStore';
import type {
  ChapterDoc,
  ComicPageDoc,
  MarketingAssetDoc,
  PublishingExportDoc,
  StoryProject,
} from '../../types/storyverse';

interface PublishingMarketingViewProps {
  mode: 'publishing' | 'marketing';
  project: StoryProject | null;
  chapters: ChapterDoc[];
  comicPages: ComicPageDoc[];
  exportsList: PublishingExportDoc[];
  marketingAssets: MarketingAssetDoc[];
  onRefreshProjectData: () => Promise<void>;
  onOpenWizard: () => void;
}

const TRIM_OPTIONS: Array<{ value: '6x9' | '5.5x8.5' | '8.5x11' | '5x8' | 'comic-6.625x10.25'; label: string }> = [
  { value: '6x9', label: '6" × 9" Standard Trade Paperback' },
  { value: '5.5x8.5', label: '5.5" × 8.5" Digest Novel' },
  { value: '5x8', label: '5" × 8" Pocket Fiction' },
  { value: '8.5x11', label: '8.5" × 11" Illustrated / Workbook' },
  { value: 'comic-6.625x10.25', label: '6.625" × 10.25" Comic & Manga Trim' },
];

export const PublishingMarketingView: React.FC<PublishingMarketingViewProps> = ({
  mode,
  project,
  chapters,
  comicPages,
  exportsList,
  marketingAssets,
  onRefreshProjectData,
  onOpenWizard,
}) => {
  const { firebaseUser, account, spendCredits, notify } = useAuth();
  const [trimSize, setTrimSize] = useState<'6x9' | '5.5x8.5' | '8.5x11' | '5x8' | 'comic-6.625x10.25'>(
    project?.coverConfig?.trimSize || '6x9'
  );
  const [isbn, setIsbn] = useState(project?.isbn || '');
  const [authorName, setAuthorName] = useState(project?.authorName || account?.displayName || '');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const [epubValidated, setEpubValidated] = useState<boolean | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);

  // Marketing state
  const [platform, setPlatform] = useState('Amazon KDP');
  const [campaignType, setCampaignType] = useState('Book Description & Launch Hooks');
  const [tone, setTone] = useState('Cinematic & Persuasive');
  const [language, setLanguage] = useState<string>(project?.language || 'English');
  const [generatingMkt, setGeneratingMkt] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!project) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
        <h2 className="text-xl font-bold mb-2">Select or create a project first</h2>
        <button
          type="button"
          onClick={onOpenWizard}
          className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer mt-2"
        >
          Launch Project Wizard
        </button>
      </div>
    );
  }

  const handleSavePublishingMeta = async () => {
    setSavingMeta(true);
    setError(null);
    setStatusMessage(null);
    try {
      await updateProjectDoc(project.id, {
        isbn: isbn.trim().slice(0, 32),
        authorName: authorName.trim().slice(0, 120),
        coverConfig: {
          backgroundColor: project.coverConfig?.backgroundColor || '#0B0F2D',
          accentColor: project.coverConfig?.accentColor || '#00E6FF',
          textColor: project.coverConfig?.textColor || '#FFFFFF',
          fontFamily: project.coverConfig?.fontFamily || 'serif',
          layout: project.coverConfig?.layout || 'classic',
          backBlurb: project.coverConfig?.backBlurb || '',
          spineText: project.coverConfig?.spineText || project.title,
          publisherImprint: project.coverConfig?.publisherImprint || 'Story Verse Press',
          dedication: project.coverConfig?.dedication || '',
          acknowledgments: project.coverConfig?.acknowledgments || '',
          trimSize,
          pageCountEstimate: project.coverConfig?.pageCountEstimate || 120,
          paperType: project.coverConfig?.paperType || 'white',
        },
      });
      await onRefreshProjectData();
      setStatusMessage('Publishing metadata saved to project.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save metadata.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleExport = async (format: 'epub' | 'pdf' | 'print-pdf' | 'docx' | 'html') => {
    if (!firebaseUser) return;
    setExportingFormat(format);
    setError(null);
    setStatusMessage(null);
    if (format === 'epub') setEpubValidated(null);

    try {
      const watermarkNotice =
        account?.plan === 'free' && format === 'pdf'
          ? 'Generated on Story Verse AI Free Tier — upgrade to remove preview notice.'
          : undefined;

      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const resp = await fetch('/api/export/book', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          format,
          trimSize,
          authorBio: account?.authorBio || '',
          watermarkNotice,
          project: {
            ...project,
            authorName: authorName || project.authorName || account?.displayName || 'Creator',
            isbn: isbn || project.isbn,
          },
          chapters: [...chapters].sort((a, b) => a.order - b.order),
          comicPages: [...comicPages].sort((a, b) => a.pageNumber - b.pageNumber),
        }),
      });

      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        throw new Error(body.error || `Export failed (${resp.status})`);
      }

      if (format === 'epub') {
        setEpubValidated(resp.headers.get('X-Epub-Validated') === 'true');
      }

      const blob = await resp.blob();
      const extMap: Record<string, string> = {
        epub: 'epub',
        pdf: 'pdf',
        'print-pdf': 'print-ready.pdf',
        docx: 'docx',
        html: 'html',
      };
      const safeTitle = (project.title || 'story-verse-book')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'story-verse-book';
      const fileName = `${safeTitle}.${extMap[format]}`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      await saveExportLog(project.id, makeId('exp'), {
        ownerId: project.ownerId,
        projectId: project.id,
        format,
        trimSize,
        fileName,
        byteSize: blob.size,
        status: 'completed',
      });
      await notify('export', `${format.toUpperCase()} export complete`, `Downloaded ${fileName}.`);
      await onRefreshProjectData();
      setStatusMessage(`Exported ${fileName} (${Math.round(blob.size / 1024)} KB).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleGenerateMarketing = async () => {
    if (!firebaseUser) return;
    setError(null);
    setStatusMessage(null);
    setGeneratingMkt(true);
    try {
      const okCredits = await spendCredits(
        2,
        `Marketing copy (${platform}) for ${project.title}`,
        'marketing_copy',
        project.id
      );
      if (!okCredits) {
        throw new Error('At least 2 credits required to generate a marketing campaign.');
      }

      const body = await apiFetch<{ title?: string; body?: string }>('/api/ai/marketing', {
        method: 'POST',
        body: JSON.stringify({
          title: project.title,
          subtitle: project.subtitle || '',
          genre: project.genre,
          authorName: authorName || account?.displayName || 'Creator',
          outline: project.outline || project.prompt || '',
          platform,
          campaignType,
          tone,
          language,
        }),
      });

      await saveMarketingAsset(project.id, makeId('mkt'), {
        ownerId: project.ownerId,
        projectId: project.id,
        platform,
        campaignType,
        tone,
        language,
        title: body.title || `${platform} — ${campaignType}`,
        body: body.body || '',
      });
      await onRefreshProjectData();
      setStatusMessage('Marketing campaign saved to your project assets.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Marketing generation failed.');
    } finally {
      setGeneratingMkt(false);
    }
  };

  const copyAsset = (asset: MarketingAssetDoc) => {
    navigator.clipboard?.writeText(`${asset.title}\n\n${asset.body}`);
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadAsset = (asset: MarketingAssetDoc) => {
    const blob = new Blob([`${asset.title}\nPlatform: ${asset.platform}\nCampaign: ${asset.campaignType}\n\n${asset.body}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${asset.platform.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-marketing.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'marketing') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <Megaphone className="w-6 h-6 text-[#FF9800]" />
              Marketing & Launch Studio
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Generate Amazon KDP blurbs, social posts, video trailer scripts, email newsletters, and press kits for{' '}
              <span className="font-semibold">{project.title}</span>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4">
            <h2 className="font-bold text-base">Generate Campaign Asset (2 credits)</h2>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
              >
                {[
                  'Amazon KDP',
                  'Instagram',
                  'TikTok / BookTok',
                  'Facebook',
                  'YouTube Book Trailer',
                  'Email Newsletter',
                  'Press Kit & Media Release',
                  'Launch Landing Page',
                ].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Campaign Angle</label>
              <input
                type="text"
                value={campaignType}
                onChange={(e) => setCampaignType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Tone</label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
                >
                  <option>Cinematic & Persuasive</option>
                  <option>Warm & Family-Friendly</option>
                  <option>Suspenseful & Urgent</option>
                  <option>Editorial & Literary</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && <div className="text-xs text-rose-500 font-medium">{error}</div>}
            {statusMessage && <div className="text-xs text-emerald-500 font-medium">{statusMessage}</div>}

            <button
              type="button"
              disabled={generatingMkt}
              onClick={handleGenerateMarketing}
              className="w-full py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {generatingMkt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Generate Marketing Copy
            </button>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-bold text-base">
              Saved Marketing Assets ({marketingAssets.length})
            </h2>
            {marketingAssets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-10 text-center text-sm text-slate-500">
                No marketing copy generated yet for this project. Choose a platform on the left to build launch materials.
              </div>
            ) : (
              marketingAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#0066FF] dark:text-[#00E6FF]">
                        {asset.platform} · {asset.campaignType}
                      </div>
                      <h3 className="font-bold text-base">{asset.title}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyAsset(asset)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Clipboard className="w-3.5 h-3.5" />
                        {copiedId === asset.id ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadAsset(asset)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> .txt
                      </button>
                    </div>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {asset.body}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-[#0066FF]" />
          Publishing & Export Center
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Build validated EPUB 3 packages, print-ready PDFs with 0.125" bleed, DOCX manuscripts, and clean HTML editions for{' '}
          <span className="font-semibold">{project.title}</span>.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-500 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Metadata & ISBN */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4">
          <h2 className="font-bold text-base">Book Metadata & Print Trim</h2>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Author / Pen Name</label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Print Trim Size</label>
            <select
              value={trimSize}
              onChange={(e) => setTrimSize(e.target.value as typeof trimSize)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm"
            >
              {TRIM_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              ISBN (Optional — manual entry only)
            </label>
            <input
              type="text"
              placeholder="e.g. 978-0-123456-78-9"
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-sm font-mono-num"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              Official ISBNs must be registered through your national ISBN agency (e.g., Bowker in the US or Nielsen in the UK) or assigned by your distributor. Story Verse AI never generates fake ISBNs.
            </p>
          </div>
          <button
            type="button"
            disabled={savingMeta}
            onClick={handleSavePublishingMeta}
            className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:border-[#0066FF]"
          >
            <Save className="w-4 h-4" />
            {savingMeta ? 'Saving...' : 'Save Publishing Metadata'}
          </button>
        </div>

        {/* Export Format Grid */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
            <h2 className="font-bold text-base mb-4">Download Publish-Ready Formats</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  id: 'epub' as const,
                  title: 'Validated EPUB 3',
                  desc: 'Includes OPF manifest, nav.xhtml, toc.ncx, copyright front matter & cover art for KDP, Apple Books & Kobo.',
                },
                {
                  id: 'print-pdf' as const,
                  title: 'Print-Ready PDF (0.125" Bleed)',
                  desc: `Formatted to ${trimSize} trim with interior margins, front/back matter & comic panel rendering.`,
                },
                {
                  id: 'pdf' as const,
                  title: 'Standard Reader PDF',
                  desc: 'Clean digital edition for direct sharing, proof reading, and browser viewing.',
                },
                {
                  id: 'docx' as const,
                  title: 'Manuscript DOCX',
                  desc: 'Editable Word document preserving chapter headings, outline & author bio.',
                },
                {
                  id: 'html' as const,
                  title: 'Single-File Web HTML',
                  desc: 'Self-contained typographic reader file ready for web embeds or sample previews.',
                },
              ].map((fmt) => (
                <div
                  key={fmt.id}
                  className="rounded-xl border border-slate-200 dark:border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#0066FF]" />
                      {fmt.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{fmt.desc}</p>
                    {fmt.id === 'epub' && epubValidated !== null && (
                      <div className="text-xs text-emerald-500 font-semibold mt-2">
                        EPUB 3 package validation: {epubValidated ? 'PASSED' : 'CHECK WARNINGS'}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={exportingFormat !== null}
                    onClick={() => handleExport(fmt.id)}
                    className="py-2 px-3 rounded-lg sv-gradient-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {exportingFormat === fmt.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    Build & Download
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* KDP Upload Checklist */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
            <h2 className="font-bold text-base mb-2">Kindle Direct Publishing (KDP) Launch Checklist</h2>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-disc pl-5">
              <li>Download your validated EPUB 3 file for Kindle eBook upload, or Print-Ready PDF ({trimSize}) for KDP Paperback.</li>
              <li>Verify your Front Matter dedication, copyright notice, and Back Blurb inside Cover Designer.</li>
              <li>Upload your interior file and full-wrap cover inside your KDP Bookshelf dashboard (direct API publishing is not claimed or automated).</li>
            </ul>
          </div>

          {/* Export History */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
            <h2 className="font-bold text-base mb-3">Export History ({exportsList.length})</h2>
            {exportsList.length === 0 ? (
              <p className="text-xs text-slate-500">No files exported yet for this project.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
                {exportsList.map((exp) => (
                  <div key={exp.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold">{exp.fileName}</span>
                      <span className="mx-2 text-slate-400">·</span>
                      <span className="uppercase">{exp.format}</span>
                    </div>
                    <span className="font-mono-num tabular-nums text-slate-500">
                      {Math.round(exp.byteSize / 1024)} KB · {exp.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
