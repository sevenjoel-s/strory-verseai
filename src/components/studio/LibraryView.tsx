import React, { useState } from 'react';
import {
  Archive,
  Copy,
  Edit3,
  History,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  createProjectDoc,
  deleteProjectDoc,
  listChapters,
  makeId,
  saveChapter,
  updateProjectDoc,
} from '../../lib/firestoreStore';
import type {
  AudiobookChapterDoc,
  CharacterSheetDoc,
  IllustrationDoc,
  MarketingAssetDoc,
  ProjectVersionDoc,
  PublishingExportDoc,
  StoryProject,
} from '../../types/storyverse';
import type { StudioTab } from './StudioShell';

interface LibraryViewProps {
  projects: StoryProject[];
  activeProject: StoryProject | null;
  characters: CharacterSheetDoc[];
  illustrations: IllustrationDoc[];
  audiobooks: AudiobookChapterDoc[];
  exportsList: PublishingExportDoc[];
  marketingAssets: MarketingAssetDoc[];
  versions: ProjectVersionDoc[];
  onRefreshProjects: () => Promise<void>;
  onSelectProject: (project: StoryProject, tab?: StudioTab) => void;
  onRestoreVersion: (version: ProjectVersionDoc) => Promise<void>;
}

type LibrarySection =
  | 'all'
  | 'books'
  | 'comics'
  | 'manga'
  | 'childrens'
  | 'drafts'
  | 'covers'
  | 'characters'
  | 'illustrations'
  | 'audiobooks'
  | 'exports'
  | 'marketing'
  | 'shared'
  | 'archived'
  | 'versions';

export const LibraryView: React.FC<LibraryViewProps> = ({
  projects,
  activeProject,
  characters,
  illustrations,
  audiobooks,
  exportsList,
  marketingAssets,
  versions,
  onRefreshProjects,
  onSelectProject,
  onRestoreVersion,
}) => {
  const { firebaseUser } = useAuth();
  const [section, setSection] = useState<LibrarySection>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'words'>('title');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sections: Array<{ id: LibrarySection; label: string }> = [
    { id: 'all', label: 'All Projects' },
    { id: 'books', label: 'My Books' },
    { id: 'comics', label: 'My Comics' },
    { id: 'manga', label: 'My Manga' },
    { id: 'childrens', label: "My Children's Books" },
    { id: 'drafts', label: 'My Drafts' },
    { id: 'covers', label: 'My Covers' },
    { id: 'characters', label: 'My Characters' },
    { id: 'illustrations', label: 'My Illustrations' },
    { id: 'audiobooks', label: 'My Audiobooks' },
    { id: 'exports', label: 'My Publishing Files' },
    { id: 'marketing', label: 'My Marketing Assets' },
    { id: 'shared', label: 'Shared Projects' },
    { id: 'archived', label: 'Archived Projects' },
    { id: 'versions', label: 'Version History' },
  ];

  const filteredProjects = projects
    .filter((p) => {
      if (section === 'books') return p.format === 'novel' || p.format === 'illustrated';
      if (section === 'comics') return p.format === 'comic';
      if (section === 'manga') return p.format === 'manga';
      if (section === 'childrens') return p.format === 'childrens';
      if (section === 'drafts') return p.status === 'draft' || p.status === 'generating';
      if (section === 'covers') return Boolean(p.coverImageUrl || p.coverConfig);
      if (section === 'shared') return p.ownerId !== firebaseUser?.uid || p.visibility !== 'private';
      if (section === 'archived') return p.status === 'archived';
      if (section === 'all') return p.status !== 'archived';
      return true;
    })
    .filter(
      (p) =>
        !search ||
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.genre.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) =>
      sortBy === 'words'
        ? (b.wordCount ?? 0) - (a.wordCount ?? 0)
        : a.title.localeCompare(b.title)
    );

  const handleDuplicate = async (proj: StoryProject) => {
    if (!firebaseUser) return;
    setBusyId(proj.id);
    try {
      const newId = makeId('proj');
      const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = proj;
      await createProjectDoc(newId, {
        ...rest,
        ownerId: firebaseUser.uid,
        title: `${proj.title} (Copy)`.slice(0, 200),
        status: 'draft',
        memberIds: [firebaseUser.uid],
      });
      const oldChapters = await listChapters(proj.id, proj.ownerId);
      for (const ch of oldChapters) {
        const { id: _ci, createdAt: _cc, updatedAt: _cu, ...chRest } = ch;
        await saveChapter(
          newId,
          makeId('ch'),
          { ...chRest, ownerId: firebaseUser.uid, projectId: newId },
          true
        );
      }
      await onRefreshProjects();
    } finally {
      setBusyId(null);
    }
  };

  const handleRenameSubmit = async (proj: StoryProject) => {
    if (!renameText.trim()) return;
    await updateProjectDoc(proj.id, { title: renameText.trim().slice(0, 200) });
    setRenamingId(null);
    await onRefreshProjects();
  };

  const handleArchiveToggle = async (proj: StoryProject) => {
    await updateProjectDoc(proj.id, {
      status: proj.status === 'archived' ? 'draft' : 'archived',
    });
    await onRefreshProjects();
  };

  const handleDelete = async (projId: string) => {
    await deleteProjectDoc(projId);
    setConfirmDeleteId(null);
    await onRefreshProjects();
  };

  const isAssetTab = ['characters', 'illustrations', 'audiobooks', 'exports', 'marketing', 'versions'].includes(
    section
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">My Studio Library</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Manage manuscripts, comics, covers, characters, audio chapters, exports, and saved versions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search library..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111740] text-sm"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'title' | 'words')}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111740] text-sm"
          >
            <option value="title">Sort: Title A–Z</option>
            <option value="words">Sort: Word Count</option>
          </select>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-200 dark:border-white/10">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              section === s.id
                ? 'bg-[#0066FF] text-white'
                : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-[#0066FF]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Sub-asset Views for Active Project */}
      {isAssetTab ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-base">
              {sections.find((s) => s.id === section)?.label}
              {activeProject ? ` — ${activeProject.title}` : ''}
            </h2>
          </div>

          {!activeProject ? (
            <p className="text-sm text-slate-500">Select a project from All Projects to inspect its assets.</p>
          ) : section === 'characters' ? (
            characters.length === 0 ? (
              <p className="text-sm text-slate-500">No characters created for this project yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {characters.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10">
                    <div className="font-bold">{c.name}</div>
                    <div className="text-xs text-slate-500 mb-2">{c.role || 'Character'} · {c.approved ? 'Approved' : 'Draft'}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{c.appearance || c.bio}</p>
                  </div>
                ))}
              </div>
            )
          ) : section === 'illustrations' ? (
            illustrations.length === 0 ? (
              <p className="text-sm text-slate-500">No illustrations saved for this project yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {illustrations.map((ill) => (
                  <div key={ill.id} className="p-3 rounded-xl border border-slate-200 dark:border-white/10">
                    <img src={ill.imageUrl} alt={ill.title} className="w-full h-40 object-cover rounded-lg mb-2" />
                    <div className="text-sm font-semibold">{ill.title}</div>
                    <div className="text-xs text-slate-500">{ill.style}</div>
                  </div>
                ))}
              </div>
            )
          ) : section === 'audiobooks' ? (
            audiobooks.length === 0 ? (
              <p className="text-sm text-slate-500">No audio tracks generated for this project yet.</p>
            ) : (
              <div className="space-y-3">
                {audiobooks.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm">{a.chapterTitle}</div>
                      <div className="text-xs text-slate-500">Voice: {a.voiceName}</div>
                    </div>
                    <audio controls src={a.audioDataUrl} className="h-9" />
                  </div>
                ))}
              </div>
            )
          ) : section === 'exports' ? (
            exportsList.length === 0 ? (
              <p className="text-sm text-slate-500">No files exported yet for this project.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-white/10 text-sm">
                {exportsList.map((ex) => (
                  <div key={ex.id} className="py-3 flex items-center justify-between">
                    <span className="font-medium">{ex.fileName}</span>
                    <span className="font-mono-num tabular-nums text-xs text-slate-500">
                      {ex.format.toUpperCase()} · {Math.round(ex.byteSize / 1024)} KB
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : section === 'marketing' ? (
            marketingAssets.length === 0 ? (
              <p className="text-sm text-slate-500">No marketing assets saved yet.</p>
            ) : (
              <div className="space-y-3">
                {marketingAssets.map((m) => (
                  <div key={m.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10">
                    <div className="text-xs text-slate-500 mb-1">{m.platform} · {m.campaignType}</div>
                    <div className="font-bold text-sm mb-1">{m.title}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))}
              </div>
            )
          ) : versions.length === 0 ? (
            <p className="text-sm text-slate-500">No saved version snapshots for this project yet.</p>
          ) : (
            <div className="space-y-3">
              {versions.map((v) => (
                <div key={v.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-sm inline-flex items-center gap-2">
                      <History className="w-4 h-4 text-[#0066FF]" />
                      {v.label}
                    </div>
                    <div className="text-xs text-slate-500 font-mono-num tabular-nums">
                      {v.chaptersCount} chapters · {v.wordCount} words
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreVersion(v)}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 hover:border-[#0066FF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-10 text-center text-sm text-slate-500">
          No projects found in this library section.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((proj) => (
            <div
              key={proj.id}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  {proj.format.toUpperCase()} · {proj.genre} · {proj.status}
                </div>
                {renamingId === proj.id ? (
                  <div className="flex gap-2 mb-3">
                    <input
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#0066FF] bg-transparent text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameSubmit(proj)}
                      className="px-3 py-1.5 rounded-lg bg-[#0066FF] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <h3 className="font-bold text-base mb-1">{proj.title}</h3>
                )}
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-4">
                  {proj.subtitle || proj.prompt}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between text-xs text-slate-500 font-mono-num tabular-nums">
                  <span>{proj.wordCount ?? 0} words</span>
                  <span>{proj.chapterCount ?? 0} chapters</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectProject(
                        proj,
                        proj.format === 'comic' || proj.format === 'manga' ? 'comic' : 'book'
                      )
                    }
                    className="px-3 py-1.5 rounded-lg sv-gradient-primary text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Studio
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(proj.id);
                        setRenameText(proj.title);
                      }}
                      title="Rename"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#0066FF] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === proj.id}
                      onClick={() => handleDuplicate(proj)}
                      title="Duplicate"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#0066FF] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveToggle(proj)}
                      title={proj.status === 'archived' ? 'Unarchive' : 'Archive'}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#0066FF] cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === proj.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(proj.id)}
                        className="px-2 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        title="Delete"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-rose-500 text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
