import React, { useEffect, useState } from 'react';
import { Check, Globe2, ImagePlus, Plus, Save, Sparkles, Trash2, UserCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/firebase';
import {
  capImageForFirestore,
  makeId,
  removeCharacter,
  saveCharacter,
  saveWorld,
} from '../../lib/firestoreStore';
import type { CharacterSheetDoc, StoryProject, WorldBibleDoc } from '../../types/storyverse';

interface CharacterWorldViewProps {
  mode: 'characters' | 'world';
  project: StoryProject | null;
  characters: CharacterSheetDoc[];
  worlds: WorldBibleDoc[];
  onRefreshProjectData: () => Promise<void>;
  onOpenWizard: () => void;
}

export const CharacterWorldView: React.FC<CharacterWorldViewProps> = ({
  mode,
  project,
  characters,
  worlds,
  onRefreshProjectData,
  onOpenWizard,
}) => {
  const { account, spendCredits } = useAuth();
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [charDraft, setCharDraft] = useState<Partial<CharacterSheetDoc>>({});
  const [worldDraft, setWorldDraft] = useState<Partial<WorldBibleDoc>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const activeChar = characters.find((c) => c.id === selectedCharId) || characters[0] || null;
  const activeWorld = worlds[0] || null;

  useEffect(() => {
    if (activeChar) setCharDraft(activeChar);
  }, [activeChar?.id]);

  useEffect(() => {
    if (activeWorld) setWorldDraft(activeWorld);
    else if (project) setWorldDraft({ name: `${project.title} World Bible`, locations: [] });
  }, [activeWorld?.id, project?.id]);

  if (!project) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
        <h2 className="text-xl font-bold mb-2">Select or create a story project first</h2>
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

  const handleSaveCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!charDraft.name?.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const id = activeChar?.id || makeId('char');
      await saveCharacter(
        project.id,
        id,
        {
          ownerId: project.ownerId,
          projectId: project.id,
          name: charDraft.name,
          age: charDraft.age || '',
          role: charDraft.role || '',
          bio: charDraft.bio || '',
          personality: charDraft.personality || '',
          appearance: charDraft.appearance || '',
          hair: charDraft.hair || '',
          eyes: charDraft.eyes || '',
          skin: charDraft.skin || '',
          clothing: charDraft.clothing || '',
          accessories: charDraft.accessories || '',
          bodyType: charDraft.bodyType || '',
          expressions: charDraft.expressions || '',
          poses: charDraft.poses || '',
          relationships: charDraft.relationships || '',
          development: charDraft.development || '',
          referenceImageUrl: charDraft.referenceImageUrl,
          approved: Boolean(charDraft.approved),
        },
        !activeChar
      );
      await onRefreshProjectData();
      setNotice('Character consistency sheet saved.');
    } finally {
      setBusy(false);
    }
  };

  const handleNewCharacter = async () => {
    const id = makeId('char');
    await saveCharacter(
      project.id,
      id,
      {
        ownerId: project.ownerId,
        projectId: project.id,
        name: 'New Character',
        role: 'Supporting',
        approved: false,
      },
      true
    );
    await onRefreshProjectData();
    setSelectedCharId(id);
  };

  const handleGenerateCharPortrait = async () => {
    if (!charDraft.name || !account || account.credits < 2) {
      setNotice('Requires 2 credits to generate character reference portrait.');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const charPrompt = `Character reference portrait for ${charDraft.name}, ${charDraft.age || ''}. Hair: ${charDraft.hair || ''}. Eyes: ${charDraft.eyes || ''}. Skin: ${charDraft.skin || ''}. Clothing: ${charDraft.clothing || ''}. Accessories: ${charDraft.accessories || ''}. Appearance: ${charDraft.appearance || ''}.`;
      const res = await apiFetch<{ imageDataUrl: string }>('/api/ai/generate-image', {
        method: 'POST',
        body: JSON.stringify({
          prompt: charPrompt,
          style: 'Character Model Sheet / Storybook Portrait',
          aspectRatio: '1:1',
        }),
      });
      const capped = capImageForFirestore(res.imageDataUrl, 300_000);
      if (capped) {
        setCharDraft((prev) => ({ ...prev, referenceImageUrl: capped }));
      }
      await spendCredits(2, `Character portrait: ${charDraft.name}`, 'character_portrait', project.id);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to generate portrait.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadCharRef = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      if (url.length > 320_000) {
        setNotice('Please select an image under 230 KB for reference storage.');
        return;
      }
      setCharDraft((prev) => ({ ...prev, referenceImageUrl: url }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveWorld = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!worldDraft.name?.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const id = activeWorld?.id || makeId('world');
      await saveWorld(
        project.id,
        id,
        {
          ownerId: project.ownerId,
          projectId: project.id,
          name: worldDraft.name,
          description: worldDraft.description || '',
          kingdoms: worldDraft.kingdoms || '',
          cities: worldDraft.cities || '',
          cultures: worldDraft.cultures || '',
          history: worldDraft.history || '',
          magicOrTechSystem: worldDraft.magicOrTechSystem || '',
          organizations: worldDraft.organizations || '',
          languages: worldDraft.languages || '',
          politicalStructures: worldDraft.politicalStructures || '',
          importantEvents: worldDraft.importantEvents || '',
          locations: worldDraft.locations || [],
        },
        !activeWorld
      );
      await onRefreshProjectData();
      setNotice('World Bible saved. Future chapters & continuity checks will respect these rules.');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'world') {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0066FF] dark:text-[#00E6FF]">
              World Building Studio
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight">{project.title} — World Bible</h1>
          </div>
          <Globe2 className="w-6 h-6 text-[#00E6FF]" />
        </div>

        {notice && (
          <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-sm text-emerald-500">
            {notice}
          </div>
        )}

        <form
          onSubmit={handleSaveWorld}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">World / Universe Name</label>
              <input
                required
                value={worldDraft.name || ''}
                onChange={(e) => setWorldDraft({ ...worldDraft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Languages & Dialects</label>
              <input
                value={worldDraft.languages || ''}
                onChange={(e) => setWorldDraft({ ...worldDraft, languages: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">World Overview & Geography</label>
            <textarea
              rows={3}
              value={worldDraft.description || ''}
              onChange={(e) => setWorldDraft({ ...worldDraft, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                ['kingdoms', 'Kingdoms, Nations & Realms'],
                ['cities', 'Major Cities & Landmarks'],
                ['cultures', 'Cultures, Customs & Traditions'],
                ['magicOrTechSystem', 'Magic or Technology Rules'],
                ['organizations', 'Guilds, Factions & Orders'],
                ['politicalStructures', 'Political & Governance Systems'],
                ['history', 'Deep History & Eras'],
                ['importantEvents', 'Catalyst Timeline Events'],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="block text-xs font-semibold mb-1">{label}</label>
                <textarea
                  rows={3}
                  value={(worldDraft[field] as string) || ''}
                  onChange={(e) => setWorldDraft({ ...worldDraft, [field]: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-xs"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save World Bible
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#8A2BE2] dark:text-[#FF9800]">
            Character Consistency System
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight">{project.title} — Cast & Sheets</h1>
        </div>
        <button
          type="button"
          onClick={handleNewCharacter}
          className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Character
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-sm text-amber-600 dark:text-amber-300">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-4 space-y-2.5">
          {characters.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 p-6 text-xs text-slate-500">
              No characters yet. Click New Character to create a reference sheet.
            </div>
          ) : (
            characters.map((ch) => (
              <div
                key={ch.id}
                onClick={() => setSelectedCharId(ch.id)}
                className={`p-3.5 rounded-xl border cursor-pointer flex items-center justify-between gap-3 ${
                  activeChar?.id === ch.id
                    ? 'border-[#0066FF] bg-[#0066FF]/10'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {ch.referenceImageUrl ? (
                    <img
                      src={ch.referenceImageUrl}
                      alt={ch.name}
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-slate-200 dark:bg-white/10 flex items-center justify-center font-bold text-sm shrink-0">
                      {ch.name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{ch.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {ch.role || 'Character'} · {ch.approved ? 'Approved Ref' : 'Draft'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeCharacter(project.id, ch.id).then(onRefreshProjectData);
                  }}
                  className="p-1.5 text-rose-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </aside>

        <form
          onSubmit={handleSaveCharacter}
          className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
            <div className="flex items-center gap-4">
              {charDraft.referenceImageUrl ? (
                <img
                  src={charDraft.referenceImageUrl}
                  alt={charDraft.name || 'Character reference'}
                  className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-white/15"
                />
              ) : (
                <div className="w-20 h-20 rounded-xl border border-dashed border-slate-300 dark:border-white/20 flex items-center justify-center text-xs text-slate-400 text-center p-2">
                  No Ref Image
                </div>
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGenerateCharPortrait}
                    className="px-3 py-1.5 rounded-lg sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Generate Portrait
                  </button>
                  <label className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" /> Upload Ref
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadCharRef(f);
                      }}
                    />
                  </label>
                </div>
                <p className="text-[11px] text-slate-500">
                  Approved traits & reference portraits are passed to future scene illustrations.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCharDraft((p) => ({ ...p, approved: !p.approved }))}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                charDraft.approved
                  ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-500'
                  : 'border border-slate-200 dark:border-white/15'
              }`}
            >
              {charDraft.approved ? <Check className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
              {charDraft.approved ? 'Design Approved' : 'Approve Design'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Character Name</label>
              <input
                required
                value={charDraft.name || ''}
                onChange={(e) => setCharDraft({ ...charDraft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Age</label>
              <input
                value={charDraft.age || ''}
                onChange={(e) => setCharDraft({ ...charDraft, age: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Story Role</label>
              <input
                value={charDraft.role || ''}
                onChange={(e) => setCharDraft({ ...charDraft, role: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['hair', 'Hair Style & Color'],
                ['eyes', 'Eye Color & Gaze'],
                ['skin', 'Skin Tone & Marks'],
                ['bodyType', 'Build & Proportions'],
                ['clothing', 'Signature Clothing'],
                ['accessories', 'Accessories & Props'],
                ['expressions', 'Key Expressions'],
                ['poses', 'Signature Poses'],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="block text-xs font-semibold mb-1">{label}</label>
                <input
                  value={(charDraft[field] as string) || ''}
                  onChange={(e) => setCharDraft({ ...charDraft, [field]: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-xs"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Biography & Appearance Summary</label>
              <textarea
                rows={3}
                value={charDraft.bio || ''}
                onChange={(e) => setCharDraft({ ...charDraft, bio: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Personality, Relationships & Arc</label>
              <textarea
                rows={3}
                value={charDraft.personality || ''}
                onChange={(e) => setCharDraft({ ...charDraft, personality: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-transparent text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save Character Sheet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
