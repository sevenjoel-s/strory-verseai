import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CreditCard,
  FileCheck2,
  FolderKanban,
  Globe2,
  Headphones,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Palette,
  Plus,
  Settings,
  Shield,
  Store,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/firebase';
import {
  listAudiobooks,
  listChapters,
  listCharacters,
  listComicPages,
  listComments,
  listExports,
  listIllustrations,
  listMarketingAssets,
  listMembers,
  listUserProjects,
  listVersions,
  listWorlds,
  makeId,
  saveChapter,
  updateProjectDoc,
} from '../../lib/firestoreStore';
import type {
  AudiobookChapterDoc,
  ChapterDoc,
  CharacterSheetDoc,
  ComicPageDoc,
  IllustrationDoc,
  MarketingAssetDoc,
  ProjectCommentDoc,
  ProjectFormat,
  ProjectMemberDoc,
  ProjectVersionDoc,
  PublishingExportDoc,
  ServerAiJob,
  StoryProject,
  WorldBibleDoc,
} from '../../types/storyverse';
import { BrandLogo } from '../BrandLogo';
import { AudioTranslateView } from './AudioTranslateView';
import { BillingAdminSettingsView } from './BillingAdminSettingsView';
import { BookEditorView } from './BookEditorView';
import { CharacterWorldView } from './CharacterWorldView';
import { ComicMangaEditorView } from './ComicMangaEditorView';
import { DashboardOverview } from './DashboardOverview';
import { IllustrationCoverView } from './IllustrationCoverView';
import { LibraryView } from './LibraryView';
import { MarketplaceTeamAnalyticsView } from './MarketplaceTeamAnalyticsView';
import { ProjectWizard } from './ProjectWizard';
import { PublishingMarketingView } from './PublishingMarketingView';

export type StudioTab =
  | 'overview'
  | 'library'
  | 'wizard'
  | 'book'
  | 'comic'
  | 'characters'
  | 'world'
  | 'illustrations'
  | 'cover'
  | 'audiobooks'
  | 'translation'
  | 'publishing'
  | 'marketing'
  | 'marketplace'
  | 'team'
  | 'analytics'
  | 'billing'
  | 'settings'
  | 'help'
  | 'admin';

interface StudioShellProps {
  initialPrompt?: string;
  initialFormat?: ProjectFormat;
  onExitToPublic: () => void;
}

export const StudioShell: React.FC<StudioShellProps> = ({
  initialPrompt,
  initialFormat,
  onExitToPublic,
}) => {
  const { firebaseUser, account, isAdmin, theme, notifications, toggleTheme, signOutUser } = useAuth();
  const [activeTab, setActiveTab] = useState<StudioTab>(initialPrompt ? 'wizard' : 'overview');
  const [wizardFormat, setWizardFormat] = useState<ProjectFormat | undefined>(initialFormat);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [projects, setProjects] = useState<StoryProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [jobs, setJobs] = useState<ServerAiJob[]>([]);

  // Active project workspace subcollections
  const [chapters, setChapters] = useState<ChapterDoc[]>([]);
  const [comicPages, setComicPages] = useState<ComicPageDoc[]>([]);
  const [characters, setCharacters] = useState<CharacterSheetDoc[]>([]);
  const [worlds, setWorlds] = useState<WorldBibleDoc[]>([]);
  const [illustrations, setIllustrations] = useState<IllustrationDoc[]>([]);
  const [audiobooks, setAudiobooks] = useState<AudiobookChapterDoc[]>([]);
  const [exportsList, setExportsList] = useState<PublishingExportDoc[]>([]);
  const [marketingAssets, setMarketingAssets] = useState<MarketingAssetDoc[]>([]);
  const [versions, setVersions] = useState<ProjectVersionDoc[]>([]);
  const [comments, setComments] = useState<ProjectCommentDoc[]>([]);
  const [members, setMembers] = useState<ProjectMemberDoc[]>([]);

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0] || null;

  const refreshProjects = useCallback(async () => {
    if (!firebaseUser) return;
    const list = await listUserProjects(firebaseUser.uid).catch(() => []);
    setProjects(list);
    if (!activeProjectId && list.length > 0) {
      setActiveProjectId(list[0].id);
    }
  }, [firebaseUser, activeProjectId]);

  const refreshJobs = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const body = await apiFetch<{ jobs?: ServerAiJob[] }>('/api/jobs');
      setJobs(body.jobs || []);
    } catch {
      // ignore transient poll error
    }
  }, [firebaseUser]);

  const refreshProjectData = useCallback(async () => {
    if (!activeProject) {
      setChapters([]);
      setComicPages([]);
      setCharacters([]);
      setWorlds([]);
      setIllustrations([]);
      setAudiobooks([]);
      setExportsList([]);
      setMarketingAssets([]);
      setVersions([]);
      setComments([]);
      setMembers([]);
      return;
    }
    const pid = activeProject.id;
    const owner = activeProject.ownerId;
    const [ch, cp, chars, wrlds, ill, aud, exps, mkts, vers, cmts, mems] = await Promise.all([
      listChapters(pid, owner).catch(() => []),
      listComicPages(pid, owner).catch(() => []),
      listCharacters(pid, owner).catch(() => []),
      listWorlds(pid, owner).catch(() => []),
      listIllustrations(pid, owner).catch(() => []),
      listAudiobooks(pid, owner).catch(() => []),
      listExports(pid, owner).catch(() => []),
      listMarketingAssets(pid, owner).catch(() => []),
      listVersions(pid, owner).catch(() => []),
      listComments(pid, owner).catch(() => []),
      listMembers(pid, owner).catch(() => []),
    ]);
    setChapters(ch);
    setComicPages(cp);
    setCharacters(chars);
    setWorlds(wrlds);
    setIllustrations(ill);
    setAudiobooks(aud);
    setExportsList(exps);
    setMarketingAssets(mkts);
    setVersions(vers);
    setComments(cmts);
    setMembers(mems);
  }, [activeProject?.id, activeProject?.ownerId]);

  useEffect(() => {
    refreshProjects();
    refreshJobs();
  }, [refreshProjects, refreshJobs]);

  useEffect(() => {
    refreshProjectData();
  }, [refreshProjectData]);

  const handleCancelJob = async (jobId: string) => {
    await apiFetch(`/api/jobs/${jobId}/cancel`, { method: 'POST' });
    await refreshJobs();
  };

  const handleSelectProject = (project: StoryProject, targetTab?: StudioTab) => {
    setActiveProjectId(project.id);
    if (targetTab) {
      setActiveTab(targetTab);
    }
    setSidebarOpen(false);
  };

  const handleNavigateTab = (tab: StudioTab, presetFormat?: ProjectFormat) => {
    if (presetFormat) setWizardFormat(presetFormat);
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const handleRestoreVersion = async (version: ProjectVersionDoc) => {
    if (!activeProject || !firebaseUser) return;
    try {
      const parsed = JSON.parse(version.snapshotText) as Array<{ title: string; content: string }>;
      if (Array.isArray(parsed)) {
        for (let i = 0; i < parsed.length; i++) {
          const item = parsed[i];
          const existing = chapters[i];
          await saveChapter(
            activeProject.id,
            existing?.id || makeId('ch'),
            {
              ownerId: activeProject.ownerId,
              projectId: activeProject.id,
              order: i + 1,
              title: item.title || `Chapter ${i + 1}`,
              content: item.content || '',
              wordCount: (item.content || '').split(/\s+/).filter(Boolean).length,
              status: existing?.status || 'draft',
            },
            !existing
          );
        }
        await updateProjectDoc(activeProject.id, { wordCount: version.wordCount });
        await refreshProjectData();
        setActiveTab('book');
      }
    } catch {
      // ignore invalid snapshot JSON
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navGroups: Array<{
    title: string;
    items: Array<{ id: StudioTab; label: string; icon: React.ReactNode }>;
  }> = [
    {
      title: 'Workspace',
      items: [
        { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'library', label: 'My Library', icon: <FolderKanban className="w-4 h-4" /> },
        { id: 'wizard', label: 'Create Project', icon: <Plus className="w-4 h-4" /> },
      ],
    },
    {
      title: 'Writing & Visual Studios',
      items: [
        { id: 'book', label: 'Book Studio', icon: <BookOpen className="w-4 h-4" /> },
        { id: 'comic', label: 'Comic & Manga', icon: <Layers className="w-4 h-4" /> },
        { id: 'characters', label: 'Characters', icon: <UserCheck className="w-4 h-4" /> },
        { id: 'world', label: 'World Bible', icon: <Globe2 className="w-4 h-4" /> },
        { id: 'illustrations', label: 'Illustrations', icon: <ImageIcon className="w-4 h-4" /> },
        { id: 'cover', label: 'Cover Designer', icon: <Palette className="w-4 h-4" /> },
      ],
    },
    {
      title: 'Audio, Translation & Growth',
      items: [
        { id: 'audiobooks', label: 'Audiobooks', icon: <Headphones className="w-4 h-4" /> },
        { id: 'translation', label: 'Translation', icon: <Languages className="w-4 h-4" /> },
        { id: 'publishing', label: 'Publishing', icon: <FileCheck2 className="w-4 h-4" /> },
        { id: 'marketing', label: 'Marketing Studio', icon: <Megaphone className="w-4 h-4" /> },
        { id: 'marketplace', label: 'Marketplace', icon: <Store className="w-4 h-4" /> },
      ],
    },
    {
      title: 'Team & Account',
      items: [
        { id: 'team', label: 'Team Workspace', icon: <Users className="w-4 h-4" /> },
        { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'billing', label: 'Credits & Billing', icon: <CreditCard className="w-4 h-4" /> },
        { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
        { id: 'help', label: 'Help Center', icon: <HelpCircle className="w-4 h-4" /> },
        ...(isAdmin ? [{ id: 'admin' as StudioTab, label: 'Admin Panel', icon: <Shield className="w-4 h-4 text-[#FF9800]" /> }] : []),
      ],
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F8FAFF] dark:bg-[#0B0F2D] text-[#0B0F2D] dark:text-white">
      {/* Desktop & Mobile Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 dark:border-white/10 bg-white dark:bg-[#080C26] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <button type="button" onClick={() => setActiveTab('overview')} className="cursor-pointer">
            <BrandLogo size={32} />
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-5">
          {navGroups.map((grp) => (
            <div key={grp.title}>
              <div className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {grp.title}
              </div>
              <div className="space-y-0.5">
                {grp.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigateTab(item.id)}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer ${
                        active
                          ? 'sv-gradient-primary text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-white/10 space-y-2">
          <button
            type="button"
            onClick={onExitToPublic}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold flex items-center gap-2 hover:border-[#0066FF] cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Public Showcase
          </button>
          <button
            type="button"
            onClick={signOutUser}
            className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 flex items-center gap-2 hover:bg-rose-500/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-20 border-b border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#0B0F2D]/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-white/15"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-xs font-semibold text-slate-500">Active Project:</span>
              <select
                value={activeProject?.id || ''}
                onChange={(e) => {
                  const found = projects.find((p) => p.id === e.target.value);
                  if (found) setActiveProjectId(found.id);
                }}
                className="max-w-[200px] sm:max-w-xs truncate rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111740] px-3 py-1.5 text-xs font-semibold"
              >
                {projects.length === 0 ? (
                  <option value="">No projects yet</option>
                ) : (
                  projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.format})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className="text-xs font-bold font-mono-num tabular-nums text-[#0066FF] dark:text-[#00E6FF] cursor-pointer whitespace-nowrap"
            >
              {account?.credits ?? 0} credits
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="relative p-2 rounded-xl border border-slate-200 dark:border-white/15 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF9800] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-white/15 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <DashboardOverview
              account={account}
              projects={projects}
              totalIllustrations={illustrations.length}
              totalAudiobooks={audiobooks.length}
              jobs={jobs}
              onCancelJob={handleCancelJob}
              onSelectProject={handleSelectProject}
              onNavigateTab={handleNavigateTab}
            />
          )}

          {activeTab === 'library' && (
            <LibraryView
              projects={projects}
              activeProject={activeProject}
              characters={characters}
              illustrations={illustrations}
              audiobooks={audiobooks}
              exportsList={exportsList}
              marketingAssets={marketingAssets}
              versions={versions}
              onRefreshProjects={refreshProjects}
              onSelectProject={handleSelectProject}
              onRestoreVersion={handleRestoreVersion}
            />
          )}

          {activeTab === 'wizard' && (
            <ProjectWizard
              initialPrompt={initialPrompt}
              initialFormat={wizardFormat}
              onCreated={async (proj, targetTab) => {
                await refreshProjects();
                setActiveProjectId(proj.id);
                setActiveTab(targetTab);
                await refreshJobs();
              }}
            />
          )}

          {activeTab === 'book' && (
            <BookEditorView
              project={activeProject}
              chapters={chapters}
              characters={characters}
              worlds={worlds}
              onRefreshProjectData={refreshProjectData}
              onOpenWizard={() => handleNavigateTab('wizard', 'novel')}
            />
          )}

          {activeTab === 'comic' && (
            <ComicMangaEditorView
              project={activeProject}
              comicPages={comicPages}
              characters={characters}
              onRefreshProjectData={refreshProjectData}
              onOpenWizard={() => handleNavigateTab('wizard', 'comic')}
            />
          )}

          {(activeTab === 'characters' || activeTab === 'world') && (
            <CharacterWorldView
              mode={activeTab}
              project={activeProject}
              characters={characters}
              worlds={worlds}
              onRefreshProjectData={refreshProjectData}
              onOpenWizard={() => handleNavigateTab('wizard', 'novel')}
            />
          )}

          {(activeTab === 'illustrations' || activeTab === 'cover') && (
            <IllustrationCoverView
              mode={activeTab}
              project={activeProject}
              illustrations={illustrations}
              characters={characters}
              onRefreshProjectData={refreshProjectData}
              onOpenWizard={() => handleNavigateTab('wizard', 'illustrated')}
            />
          )}

          {(activeTab === 'audiobooks' || activeTab === 'translation') && (
            <AudioTranslateView
              mode={activeTab}
              project={activeProject}
              chapters={chapters}
              characters={characters}
              audiobooks={audiobooks}
              onRefreshProjectData={refreshProjectData}
              onOpenWizard={() => handleNavigateTab('wizard', 'novel')}
            />
          )}

          {(activeTab === 'publishing' || activeTab === 'marketing') && (
            <PublishingMarketingView
              mode={activeTab}
              project={activeProject}
              chapters={chapters}
              comicPages={comicPages}
              exportsList={exportsList}
              marketingAssets={marketingAssets}
              onRefreshProjectData={refreshProjectData}
              onOpenWizard={() => handleNavigateTab('wizard', 'novel')}
            />
          )}

          {(activeTab === 'marketplace' || activeTab === 'team' || activeTab === 'analytics') && (
            <MarketplaceTeamAnalyticsView
              mode={activeTab}
              projects={projects}
              activeProject={activeProject}
              chapters={chapters}
              illustrations={illustrations}
              audiobooks={audiobooks}
              exportsList={exportsList}
              comments={comments}
              members={members}
              onRefreshProjectData={refreshProjectData}
              onRefreshProjects={refreshProjects}
              onOpenWizard={() => handleNavigateTab('wizard', 'novel')}
            />
          )}

          {(activeTab === 'billing' || activeTab === 'settings' || activeTab === 'help' || activeTab === 'admin') && (
            <BillingAdminSettingsView mode={activeTab} projects={projects} />
          )}
        </main>
      </div>
    </div>
  );
};
