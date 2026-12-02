import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  MessageSquare,
  Search,
  ShoppingBag,
  Star,
  Store,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/firebase';
import {
  addMarketplaceReview,
  capImageForFirestore,
  createOrder,
  listActiveMarketplace,
  listMarketplaceReviews,
  listSellerOrders,
  makeId,
  publishToMarketplace,
  resolveComment,
  saveComment,
  saveMember,
  updateProjectDoc,
} from '../../lib/firestoreStore';
import type {
  AudiobookChapterDoc,
  ChapterDoc,
  IllustrationDoc,
  MarketplaceListingDoc,
  MarketplaceReviewDoc,
  OrderDoc,
  ProjectCommentDoc,
  ProjectMemberDoc,
  PublishingExportDoc,
  StoryProject,
} from '../../types/storyverse';

interface MarketplaceTeamAnalyticsViewProps {
  mode: 'marketplace' | 'team' | 'analytics';
  projects: StoryProject[];
  activeProject: StoryProject | null;
  chapters: ChapterDoc[];
  illustrations: IllustrationDoc[];
  audiobooks: AudiobookChapterDoc[];
  exportsList: PublishingExportDoc[];
  comments: ProjectCommentDoc[];
  members: ProjectMemberDoc[];
  onRefreshProjectData: () => Promise<void>;
  onRefreshProjects: () => Promise<void>;
  onOpenWizard: () => void;
}

export const MarketplaceTeamAnalyticsView: React.FC<MarketplaceTeamAnalyticsViewProps> = ({
  mode,
  projects,
  activeProject,
  chapters,
  illustrations,
  audiobooks,
  exportsList,
  comments,
  members,
  onRefreshProjectData,
  onRefreshProjects,
  onOpenWizard,
}) => {
  const { firebaseUser, account } = useAuth();

  // Marketplace state
  const [listings, setListings] = useState<MarketplaceListingDoc[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [selectedListing, setSelectedListing] = useState<MarketplaceListingDoc | null>(null);
  const [reviews, setReviews] = useState<MarketplaceReviewDoc[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [pubCategory, setPubCategory] = useState<MarketplaceListingDoc['category']>('book');
  const [pubPriceUsd, setPubPriceUsd] = useState('0');
  const [pubDesc, setPubDesc] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [mktMessage, setMktMessage] = useState<string | null>(null);
  const [mktError, setMktError] = useState<string | null>(null);

  // Team state
  const [inviteUid, setInviteUid] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<ProjectMemberDoc['role']>('editor');
  const [inviteNote, setInviteNote] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [teamMsg, setTeamMsg] = useState<string | null>(null);

  // Analytics state
  const [sellerOrders, setSellerOrders] = useState<OrderDoc[]>([]);

  useEffect(() => {
    if (mode === 'marketplace') {
      listActiveMarketplace().then(setListings).catch(() => {});
    } else if (mode === 'analytics' && firebaseUser) {
      listSellerOrders(firebaseUser.uid).then(setSellerOrders).catch(() => {});
      listActiveMarketplace().then(setListings).catch(() => {});
    }
  }, [mode, firebaseUser?.uid]);

  useEffect(() => {
    if (selectedListing) {
      listMarketplaceReviews(selectedListing.id).then(setReviews).catch(() => setReviews([]));
    }
  }, [selectedListing?.id]);

  // Marketplace Handlers
  const handlePublishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account || !activeProject) return;
    setMktError(null);
    setMktMessage(null);
    if (!rightsConfirmed) {
      setMktError('You must confirm copyright ownership or licensing rights before publishing.');
      return;
    }
    const priceCents = Math.max(0, Math.round(Number(pubPriceUsd || 0) * 100));
    const listingId = makeId('mkt');
    try {
      const preview =
        chapters[0]?.content?.slice(0, 1200) ||
        activeProject.outline?.slice(0, 1200) ||
        activeProject.prompt ||
        'Preview coming soon.';

      await publishToMarketplace(listingId, {
        sellerId: firebaseUser.uid,
        sellerName: account.displayName,
        projectId: activeProject.id,
        category: pubCategory,
        title: activeProject.title,
        description: pubDesc.trim() || activeProject.subtitle || activeProject.prompt || 'Original Story Verse publication.',
        genre: activeProject.genre,
        priceCents,
        currency: 'usd',
        previewText: preview,
        coverImageUrl: capImageForFirestore(activeProject.coverImageUrl, 320_000),
        rightsConfirmed: true,
        status: 'active',
        ratingSum: 0,
        ratingCount: 0,
        downloadsCount: 0,
      });
      await updateProjectDoc(activeProject.id, { status: 'published', visibility: 'public' });
      const refreshed = await listActiveMarketplace();
      setListings(refreshed);
      await onRefreshProjects();
      setMktMessage(`Published "${activeProject.title}" to the Marketplace.`);
      setPubDesc('');
      setRightsConfirmed(false);
    } catch (err) {
      setMktError(err instanceof Error ? err.message : 'Publishing to marketplace failed.');
    }
  };

  const handleAcquireListing = async (item: MarketplaceListingDoc) => {
    if (!firebaseUser) return;
    setMktError(null);
    setMktMessage(null);
    try {
      if (item.priceCents === 0) {
        await createOrder(makeId('ord'), {
          buyerId: firebaseUser.uid,
          sellerId: item.sellerId,
          listingId: item.id,
          itemTitle: item.title,
          amountCents: 0,
          currency: item.currency || 'usd',
          paymentProvider: 'free',
          status: 'completed',
        });
        setMktMessage(`Added "${item.title}" to your orders.`);
        return;
      }

      const body = await apiFetch<{ url?: string }>('/api/billing/create-checkout-session', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'marketplace',
          listingTitle: item.title,
          amountCents: item.priceCents,
        }),
      });
      if (body.url) {
        window.location.href = body.url;
      }
    } catch (err) {
      setMktError(err instanceof Error ? err.message : 'Unable to process listing order.');
    }
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account || !selectedListing || !reviewText.trim()) return;
    try {
      await addMarketplaceReview(
        selectedListing.id,
        {
          userId: firebaseUser.uid,
          userName: account.displayName,
          rating: reviewRating,
          comment: reviewText.trim().slice(0, 2000),
        },
        selectedListing.ratingSum ?? 0,
        selectedListing.ratingCount ?? 0
      );
      setReviewText('');
      const [updatedReviews, updatedListings] = await Promise.all([
        listMarketplaceReviews(selectedListing.id),
        listActiveMarketplace(),
      ]);
      setReviews(updatedReviews);
      setListings(updatedListings);
      const nextSel = updatedListings.find((l) => l.id === selectedListing.id);
      if (nextSel) setSelectedListing(nextSel);
    } catch (err) {
      setMktError(err instanceof Error ? err.message : 'Unable to post review.');
    }
  };

  // Team Handlers
  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !inviteUid.trim() || !inviteName.trim()) return;
    setTeamMsg(null);
    const uid = inviteUid.trim();
    await saveMember(activeProject.id, uid, {
      ownerId: activeProject.ownerId,
      projectId: activeProject.id,
      userId: uid,
      email: inviteEmail.trim() || undefined,
      displayName: inviteName.trim(),
      role: inviteRole,
      taskNote: inviteNote.trim() || undefined,
    });
    const nextMembers = Array.from(new Set([...activeProject.memberIds, uid]));
    await updateProjectDoc(activeProject.id, {
      memberIds: nextMembers,
      visibility: 'team',
    });
    setInviteUid('');
    setInviteEmail('');
    setInviteName('');
    setInviteNote('');
    await onRefreshProjectData();
    await onRefreshProjects();
    setTeamMsg('Collaborator added and workspace access granted.');
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account || !activeProject || !commentBody.trim()) return;
    await saveComment(activeProject.id, makeId('cmt'), {
      ownerId: activeProject.ownerId,
      authorId: firebaseUser.uid,
      authorName: account.displayName,
      projectId: activeProject.id,
      body: commentBody.trim().slice(0, 3000),
      resolved: false,
    });
    setCommentBody('');
    await onRefreshProjectData();
  };

  if (mode === 'marketplace') {
    const filtered = listings
      .filter((l) => catFilter === 'all' || l.category === catFilter)
      .filter(
        (l) =>
          !search ||
          l.title.toLowerCase().includes(search.toLowerCase()) ||
          l.description.toLowerCase().includes(search.toLowerCase())
      );

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <Store className="w-6 h-6 text-[#8A2BE2]" />
              Story Verse Marketplace
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Discover community books, comics, manga, templates, and illustrations — or publish your own work.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search listings..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] text-sm"
            >
              <option value="all">All Categories</option>
              <option value="book">Books</option>
              <option value="comic">Comics</option>
              <option value="manga">Manga</option>
              <option value="childrens">Children&apos;s</option>
              <option value="template">Templates</option>
              <option value="illustration">Illustrations</option>
            </select>
          </div>
        </div>

        {mktError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
            {mktError}
          </div>
        )}
        {mktMessage && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-500 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {mktMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Publish Active Project Form */}
          <form
            onSubmit={handlePublishListing}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-4 h-fit"
          >
            <h2 className="font-bold text-base">Publish Work to Marketplace</h2>
            {!activeProject ? (
              <p className="text-xs text-slate-500">Open or create a project first to publish a listing.</p>
            ) : (
              <>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Selected project: <span className="font-bold">{activeProject.title}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Category</label>
                    <select
                      value={pubCategory}
                      onChange={(e) => setPubCategory(e.target.value as MarketplaceListingDoc['category'])}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
                    >
                      <option value="book">Book</option>
                      <option value="comic">Comic</option>
                      <option value="manga">Manga</option>
                      <option value="childrens">Children&apos;s</option>
                      <option value="template">Template</option>
                      <option value="illustration">Illustration</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Price (USD)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={pubPriceUsd}
                      onChange={(e) => setPubPriceUsd(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs font-mono-num"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Marketplace Description</label>
                  <textarea
                    rows={3}
                    value={pubDesc}
                    onChange={(e) => setPubDesc(e.target.value)}
                    placeholder="Synopsis, page count, art style, and reader appeal..."
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] p-3 text-xs"
                  />
                </div>
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rightsConfirmed}
                    onChange={(e) => setRightsConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm I hold original rights or commercial license to distribute this work on Story Verse Marketplace.
                  </span>
                </label>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl sv-gradient-primary text-white text-sm font-semibold cursor-pointer"
                >
                  Publish Listing
                </button>
              </>
            )}
          </form>

          {/* Marketplace Catalog */}
          <div className="lg:col-span-2 space-y-4">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center text-sm text-slate-500">
                No published listings match your search yet. Publish your own story or comic on the left!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filtered.map((item) => {
                  const avgRating =
                    item.ratingCount && item.ratingCount > 0
                      ? ((item.ratingSum ?? 0) / item.ratingCount).toFixed(1)
                      : 'New';
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                          <span className="uppercase font-semibold">{item.category}</span>
                          <span className="font-mono-num tabular-nums inline-flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 text-[#FF9800]" />
                            {avgRating} ({item.ratingCount ?? 0})
                          </span>
                        </div>
                        <h3 className="font-bold text-base">{item.title}</h3>
                        <div className="text-xs text-slate-500 mb-2">By {item.sellerName}</div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                          {item.description}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between">
                        <span className="font-bold font-mono-num tabular-nums text-sm">
                          {item.priceCents === 0 ? 'Free' : `$${(item.priceCents / 100).toFixed(2)}`}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedListing(item)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold cursor-pointer"
                          >
                            Preview & Reviews
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAcquireListing(item)}
                            className="px-3 py-1.5 rounded-lg sv-gradient-primary text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            {item.priceCents === 0 ? 'Get Free' : 'Buy'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {selectedListing && (
              <div className="rounded-2xl border border-[#0066FF]/40 bg-white dark:bg-[#111740] p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-extrabold">{selectedListing.title} — Preview & Reviews</h3>
                    <p className="text-xs text-slate-500">By {selectedListing.sellerName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedListing(null)}
                    className="text-xs font-semibold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {selectedListing.previewText && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F2D] p-4 text-xs leading-relaxed font-serif-book max-h-48 overflow-y-auto">
                    {selectedListing.previewText}
                  </div>
                )}
                <form onSubmit={handlePostReview} className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Write an honest reader review..."
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold cursor-pointer"
                  >
                    Post Review
                  </button>
                </form>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="text-xs border-t border-slate-200 dark:border-white/10 pt-2">
                      <span className="font-bold">{rev.userName}</span> · {rev.rating}/5 ★ — {rev.comment}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'team') {
    if (!activeProject) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center">
          <h2 className="text-xl font-bold mb-2">Open a project to collaborate</h2>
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

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Users className="w-6 h-6 text-[#0066FF]" />
            Team Collaboration — {activeProject.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Assign co-authors, editors, illustrators, and reviewers with role-based permissions and editorial review comments.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Team Members */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-5">
            <h2 className="font-bold text-base flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0066FF]" />
              Project Members ({members.length})
            </h2>
            <form onSubmit={handleAddMember} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Collaborator Firebase UID"
                  value={inviteUid}
                  onChange={(e) => setInviteUid(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Display Name"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as ProjectMemberDoc['role'])}
                  className="rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
                >
                  <option value="author">Author</option>
                  <option value="editor">Editor</option>
                  <option value="illustrator">Illustrator</option>
                  <option value="reviewer">Reviewer</option>
                  <option value="viewer">Viewer</option>
                  <option value="administrator">Administrator</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Assigned task note (e.g. Copyedit chapters 1-4)"
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
              />
              {teamMsg && <div className="text-xs text-emerald-500 font-medium">{teamMsg}</div>}
              <button
                type="submit"
                className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold cursor-pointer"
              >
                Add Collaborator
              </button>
            </form>

            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {members.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold">{m.displayName}</div>
                    <div className="text-slate-500">{m.taskNote || m.email || m.userId}</div>
                  </div>
                  <span className="uppercase font-semibold text-[#0066FF] dark:text-[#00E6FF]">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Editorial Comments */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6 space-y-5">
            <h2 className="font-bold text-base flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#8A2BE2]" />
              Editorial Notes & Comments ({comments.length})
            </h2>
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Leave an editorial review note..."
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F2D] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl sv-gradient-primary text-white text-xs font-semibold cursor-pointer"
              >
                Post
              </button>
            </form>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {comments.length === 0 ? (
                <p className="text-xs text-slate-500">No editorial comments yet.</p>
              ) : (
                comments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                      c.resolved
                        ? 'border-emerald-500/30 opacity-65'
                        : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{c.authorName}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await resolveComment(activeProject.id, c.id, !c.resolved);
                          await onRefreshProjectData();
                        }}
                        className="font-semibold text-[#0066FF] dark:text-[#00E6FF] cursor-pointer"
                      >
                        {c.resolved ? 'Reopen' : 'Mark Resolved'}
                      </button>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">{c.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Verified Analytics (Zero fabricated data)
  const totalWords = projects.reduce((sum, p) => sum + (p.wordCount ?? 0), 0);
  const myListings = listings.filter((l) => l.sellerId === firebaseUser?.uid);
  const verifiedRevenueCents = sellerOrders
    .filter((o) => o.status === 'completed')
    .reduce((sum, o) => sum + o.amountCents, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-[#00E6FF]" />
          Verified Creator Analytics
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Live metrics computed directly from your Firestore projects, exports, media files, and verified marketplace orders.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Projects', value: projects.length },
          { label: 'Total Words Written', value: totalWords.toLocaleString() },
          { label: 'Active Project Exports', value: exportsList.length },
          { label: 'Illustrations Saved', value: illustrations.length },
          { label: 'Audio Chapters', value: audiobooks.length },
          { label: 'Verified Sales', value: `$${(verifiedRevenueCents / 100).toFixed(2)}` },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-5"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">{metric.label}</div>
            <div className="text-2xl font-extrabold font-mono-num tabular-nums">{metric.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
          <h2 className="font-bold text-base mb-3">Projects Breakdown</h2>
          <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
            {projects.length === 0 ? (
              <p className="text-slate-500">No projects created yet.</p>
            ) : (
              projects.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between">
                  <span className="font-semibold">{p.title}</span>
                  <span className="font-mono-num tabular-nums text-slate-500">
                    {p.format} · {p.wordCount ?? 0} words · {p.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111740] p-6">
          <h2 className="font-bold text-base mb-3">Your Marketplace Listings ({myListings.length})</h2>
          <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
            {myListings.length === 0 ? (
              <p className="text-slate-500">You have not published any marketplace listings yet.</p>
            ) : (
              myListings.map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between">
                  <span className="font-semibold">{l.title}</span>
                  <span className="font-mono-num tabular-nums text-slate-500">
                    {l.ratingCount ?? 0} reviews · {l.downloadsCount ?? 0} downloads
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
