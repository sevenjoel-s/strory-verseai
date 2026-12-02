import React from 'react';
import {
  ArrowRight,
  BookOpen,
  FileCheck2,
  Headphones,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ServerAiJob, StoryProject, UserAccount } from '../../types/storyverse';
import type { StudioTab } from './StudioShell';

interface DashboardOverviewProps {
  account: UserAccount | null;
  projects: StoryProject[];
  totalIllustrations: number;
  totalAudiobooks: number;
  jobs: ServerAiJob[];
  onCancelJob: (jobId: string) => void;
  onSelectProject: (project: StoryProject, targetTab?: StudioTab) => void;
  onNavigateTab: (tab: StudioTab, presetFormat?: StoryProject['format']) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  account,
  projects,
  totalIllustrations,
  totalAudiobooks,
  jobs,
  onCancelJob,
  onSelectProject,
  onNavigateTab,
}) => {
  const activeProjects = projects.filter((p) => p.status !== 'archived');
  const totalBooks = activeProjects.filter(
    (p) => p.format === 'novel' || p.format === 'childrens' || p.format === 'illustrated'
  ).length;
  const totalComics = activeProjects.filter((p) => p.format === 'comic' || p.format === 'manga').length;
  const draftCount = activeProjects.filter((p) => p.status === 'draft' || p.status === 'generating').length;
  const publishedCount = activeProjects.filter((p) => p.status === 'published').length;

  const stats = [
    { label: 'Total Books', value: totalBooks },
    { label: 'Comics & Manga', value: totalComics },
    { label: 'Active Drafts', value: draftCount },
    { label: 'Published', value: publishedCount },
    { label: 'Illustrations', value: totalIllustrations },
    { label: 'Audio Chapters', value: totalAudiobooks },
    { label: 'Remaining Credits', value: account?.credits ?? 0, highlight: true },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {account?.displayName || 'Creator'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Plan new worlds, write chapters, design characters & comic panels, and export publish-ready editions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('wizard', 'novel')}
          className="px-5 py-3 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95"
        >
          <Plus className="w-4 h-4" />
          Create New Project
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className={`rounded-xl border p-4 ${
              s.highlight
                ? 'border-[#0066FF]/50 bg-blue-50/50 dark:bg-[#131D54]'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740]'
            }`}
          >
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">{s.label}</div>
            <div className="text-2xl font-extrabold font-mono-num tabular-nums">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Quick Creation Actions */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          Quick Creation Launchers
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: 'New Book / Novel', format: 'novel' as const, tab: 'wizard' as StudioTab, icon: <BookOpen className="w-4 h-4 text-[#0066FF]" /> },
            { label: 'New Comic Issue', format: 'comic' as const, tab: 'wizard' as StudioTab, icon: <Layers className="w-4 h-4 text-[#8A2BE2]" /> },
            { label: 'New Manga Chapter', format: 'manga' as const, tab: 'wizard' as StudioTab, icon: <Sparkles className="w-4 h-4 text-[#FF9800]" /> },
            { label: "Children's Book", format: 'childrens' as const, tab: 'wizard' as StudioTab, icon: <BookOpen className="w-4 h-4 text-[#00E6FF]" /> },
            { label: 'Illustration Studio', format: undefined, tab: 'illustrations' as StudioTab, icon: <ImageIcon className="w-4 h-4 text-[#0066FF]" /> },
          ].map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => onNavigateTab(action.tab, action.format)}
              className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] hover:border-[#0066FF] text-left flex items-center justify-between gap-2 cursor-pointer transition"
            >
              <span className="inline-flex items-center gap-2.5 text-sm font-semibold">
                {action.icon}
                {action.label}
              </span>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </button>
          ))}
        </div>
      </div>

      {/* Active & Recent Server AI Jobs */}
      {jobs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5">
          <h2 className="text-base font-bold mb-3">Recent AI Generation Jobs</h2>
          <div className="divide-y divide-slate-200 dark:divide-white/10">
            {jobs.slice(0, 5).map((job) => (
              <div key={job.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-semibold capitalize">{job.type.replace(/_/g, ' ')}</span>
                  <span className="mx-2 text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-300">{job.currentStage}</span>
                </div>
                <div className="flex items-center gap-3 font-mono-num tabular-nums text-xs">
                  <span>
                    {job.completedSteps}/{job.totalSteps}
                  </span>
                  <span
                    className={
                      job.status === 'completed'
                        ? 'text-emerald-500 font-semibold'
                        : job.status === 'failed'
                        ? 'text-rose-500 font-semibold'
                        : 'text-[#0066FF] dark:text-[#00E6FF] font-semibold'
                    }
                  >
                    {job.status.toUpperCase()}
                  </span>
                  {job.status === 'running' && (
                    <button
                      type="button"
                      onClick={() => onCancelJob(job.id)}
                      className="text-rose-500 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Projects */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Recent Projects</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('library')}
            className="text-xs font-semibold text-[#0066FF] dark:text-[#00E6FF] cursor-pointer"
          >
            View All in Library
          </button>
        </div>

        {activeProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 p-10 text-center">
            <h3 className="font-bold text-base mb-2">Your studio library is ready for your first story</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto mb-5">
              Describe an idea in the Universal Project Wizard to generate a complete Story Bible, Characters, Chapters, or Comic Pages.
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('wizard', 'novel')}
              className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer"
            >
              Launch First Project
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeProjects.slice(0, 6).map((proj) => {
              const editorTab: StudioTab =
                proj.format === 'comic' || proj.format === 'manga' ? 'comic' : 'book';
              return (
                <div
                  key={proj.id}
                  className="rounded-xl border border-slate-200 dark:border-white/10 p-5 flex flex-col justify-between hover:border-[#0066FF]/60 transition"
                >
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-medium">
                      {proj.format.toUpperCase()} · {proj.genre} · {proj.status}
                    </div>
                    <h3 className="font-bold text-base mb-1 line-clamp-1">{proj.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-4">
                      {proj.subtitle || proj.prompt || 'Saved creative project'}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs">
                    <span className="font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
                      {proj.wordCount ?? 0} words · {proj.chapterCount ?? 0} ch
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj, 'publishing')}
                        className="text-slate-500 hover:text-[#0066FF] inline-flex items-center gap-1 cursor-pointer"
                        title="Export & Publish"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj, 'audiobooks')}
                        className="text-slate-500 hover:text-[#0066FF] inline-flex items-center gap-1 cursor-pointer"
                        title="Audiobook"
                      >
                        <Headphones className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj, editorTab)}
                        className="font-semibold text-[#0066FF] dark:text-[#00E6FF] inline-flex items-center gap-1 cursor-pointer"
                      >
                        Open Studio <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
