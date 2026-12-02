import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AudiobookChapterDoc,
  AuditLogDoc,
  ChapterDoc,
  CharacterSheetDoc,
  ComicPageDoc,
  CreditTxDoc,
  IllustrationDoc,
  MarketingAssetDoc,
  MarketplaceListingDoc,
  MarketplaceReviewDoc,
  NotificationDoc,
  OrderDoc,
  ProjectCommentDoc,
  ProjectMemberDoc,
  ProjectVersionDoc,
  PublishingExportDoc,
  StoryProject,
  UserAccount,
  WorldBibleDoc,
} from '../types/storyverse';

export const ADMIN_EMAIL = 'sevenjoel326@gmail.com';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// Keep base64 payloads safely inside Firestore 1MB document limit
export function capImageForFirestore(dataUrl?: string, maxLen = 320_000): string | undefined {
  if (!dataUrl) return undefined;
  if (dataUrl.length <= maxLen) return dataUrl;
  return undefined;
}

export async function syncOrCreateUserAccount(user: User): Promise<UserAccount> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const account: UserAccount = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'Creator',
        photoURL: user.photoURL || '',
        role: 'user',
        plan: 'free',
        credits: 50,
        suspended: false,
        authorBio: '',
        authorWebsite: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, account);
      await setDoc(doc(db, 'publicAuthors', user.uid), {
        uid: user.uid,
        displayName: account.displayName,
        authorBio: '',
        authorWebsite: '',
        photoURL: account.photoURL || '',
        updatedAt: serverTimestamp(),
      });
      return account;
    }
    return snap.data() as UserAccount;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<Pick<UserAccount, 'displayName' | 'photoURL' | 'authorBio' | 'authorWebsite'>>
) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, 'publicAuthors', uid),
      {
        uid,
        displayName: patch.displayName || 'Creator',
        authorBio: patch.authorBio || '',
        authorWebsite: patch.authorWebsite || '',
        photoURL: patch.photoURL || '',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function deductUserCredits(
  uid: string,
  currentCredits: number,
  amount: number,
  reason: string,
  jobType: string,
  projectId?: string
): Promise<number> {
  const next = Math.max(0, currentCredits - amount);
  try {
    await updateDoc(doc(db, 'users', uid), {
      credits: next,
      updatedAt: serverTimestamp(),
    });
    const txId = makeId('tx');
    await setDoc(doc(db, 'creditTransactions', txId), {
      userId: uid,
      delta: -Math.abs(amount),
      reason,
      jobType,
      ...(projectId ? { projectId } : {}),
      createdAt: serverTimestamp(),
    });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function createNotification(
  userId: string,
  type: NotificationDoc['type'],
  title: string,
  message: string
) {
  const id = makeId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      userId,
      type,
      title: title.slice(0, 160),
      message: message.slice(0, 1000),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function listUserNotifications(uid: string): Promise<NotificationDoc[]> {
  try {
    const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(id: string) {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function listUserProjects(uid: string): Promise<StoryProject[]> {
  try {
    const q = query(collection(db, 'projects'), where('memberIds', 'array-contains', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoryProject, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }
}

export async function createProjectDoc(
  projectId: string,
  data: Omit<StoryProject, 'id' | 'createdAt' | 'updatedAt'>
): Promise<StoryProject> {
  try {
    const cleanData: Record<string, unknown> = {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'projects', projectId), cleanData);
    return { id: projectId, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}`);
  }
}

export async function updateProjectDoc(projectId: string, patch: Partial<StoryProject>) {
  try {
    const { id: _id, createdAt: _c, ownerId: _o, ...rest } = patch as Record<string, unknown>;
    await updateDoc(doc(db, 'projects', projectId), {
      ...rest,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function deleteProjectDoc(projectId: string) {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

// Subcollections
export async function listChapters(projectId: string, ownerId: string): Promise<ChapterDoc[]> {
  try {
    const q = query(
      collection(db, 'projects', projectId, 'chapters'),
      where('ownerId', '==', ownerId),
      orderBy('order', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChapterDoc, 'id'>) }));
  } catch {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'chapters'), where('ownerId', '==', ownerId))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChapterDoc, 'id'>) }))
      .sort((a, b) => a.order - b.order);
  }
}

export async function saveChapter(projectId: string, chapterId: string, data: Omit<ChapterDoc, 'id' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'projects', projectId, 'chapters', chapterId);
  try {
    if (isNew) {
      await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      const { ownerId: _o, projectId: _p, createdAt: _c, ...rest } = data as Record<string, unknown>;
      await updateDoc(ref, { ...rest, updatedAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `projects/${projectId}/chapters/${chapterId}`);
  }
}

export async function removeChapter(projectId: string, chapterId: string) {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'chapters', chapterId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/chapters/${chapterId}`);
  }
}

export async function listComicPages(projectId: string, ownerId: string): Promise<ComicPageDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'comicPages'), where('ownerId', '==', ownerId))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ComicPageDoc, 'id'>) }))
      .sort((a, b) => a.pageNumber - b.pageNumber);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/comicPages`);
  }
}

export async function saveComicPage(projectId: string, pageId: string, data: Omit<ComicPageDoc, 'id' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'projects', projectId, 'comicPages', pageId);
  try {
    if (isNew) {
      await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      const { ownerId: _o, projectId: _p, createdAt: _c, ...rest } = data as Record<string, unknown>;
      await updateDoc(ref, { ...rest, updatedAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `projects/${projectId}/comicPages/${pageId}`);
  }
}

export async function listCharacters(projectId: string, ownerId: string): Promise<CharacterSheetDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'characters'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CharacterSheetDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/characters`);
  }
}

export async function saveCharacter(projectId: string, charId: string, data: Omit<CharacterSheetDoc, 'id' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'projects', projectId, 'characters', charId);
  try {
    if (isNew) {
      await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      const { ownerId: _o, projectId: _p, createdAt: _c, ...rest } = data as Record<string, unknown>;
      await updateDoc(ref, { ...rest, updatedAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `projects/${projectId}/characters/${charId}`);
  }
}

export async function removeCharacter(projectId: string, charId: string) {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'characters', charId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/characters/${charId}`);
  }
}

export async function listWorlds(projectId: string, ownerId: string): Promise<WorldBibleDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'worlds'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorldBibleDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/worlds`);
  }
}

export async function saveWorld(projectId: string, worldId: string, data: Omit<WorldBibleDoc, 'id' | 'createdAt' | 'updatedAt'>, isNew: boolean) {
  const ref = doc(db, 'projects', projectId, 'worlds', worldId);
  try {
    if (isNew) {
      await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      const { ownerId: _o, projectId: _p, createdAt: _c, ...rest } = data as Record<string, unknown>;
      await updateDoc(ref, { ...rest, updatedAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `projects/${projectId}/worlds/${worldId}`);
  }
}

export async function listIllustrations(projectId: string, ownerId: string): Promise<IllustrationDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'illustrations'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IllustrationDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/illustrations`);
  }
}

export async function saveIllustration(projectId: string, illId: string, data: Omit<IllustrationDoc, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'projects', projectId, 'illustrations', illId), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/illustrations/${illId}`);
  }
}

export async function removeIllustration(projectId: string, illId: string) {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'illustrations', illId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/illustrations/${illId}`);
  }
}

export async function listAudiobooks(projectId: string, ownerId: string): Promise<AudiobookChapterDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'audiobooks'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AudiobookChapterDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/audiobooks`);
  }
}

export async function saveAudiobook(projectId: string, audioId: string, data: Omit<AudiobookChapterDoc, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'projects', projectId, 'audiobooks', audioId), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/audiobooks/${audioId}`);
  }
}

export async function listExports(projectId: string, ownerId: string): Promise<PublishingExportDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'exports'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublishingExportDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/exports`);
  }
}

export async function saveExportLog(projectId: string, exportId: string, data: Omit<PublishingExportDoc, 'id' | 'createdAt'>) {
  try {
    await setDoc(doc(db, 'projects', projectId, 'exports', exportId), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/exports/${exportId}`);
  }
}

export async function listVersions(projectId: string, ownerId: string): Promise<ProjectVersionDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'versions'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectVersionDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/versions`);
  }
}

export async function saveVersionSnapshot(projectId: string, versionId: string, data: Omit<ProjectVersionDoc, 'id' | 'createdAt'>) {
  try {
    await setDoc(doc(db, 'projects', projectId, 'versions', versionId), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/versions/${versionId}`);
  }
}

export async function listMarketingAssets(projectId: string, ownerId: string): Promise<MarketingAssetDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'marketing'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketingAssetDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/marketing`);
  }
}

export async function saveMarketingAsset(projectId: string, assetId: string, data: Omit<MarketingAssetDoc, 'id' | 'createdAt'>) {
  try {
    await setDoc(doc(db, 'projects', projectId, 'marketing', assetId), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/marketing/${assetId}`);
  }
}

export async function listComments(projectId: string, ownerId: string): Promise<ProjectCommentDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'comments'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectCommentDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/comments`);
  }
}

export async function saveComment(projectId: string, commentId: string, data: Omit<ProjectCommentDoc, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'projects', projectId, 'comments', commentId), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/comments/${commentId}`);
  }
}

export async function resolveComment(projectId: string, commentId: string, resolved: boolean) {
  try {
    await updateDoc(doc(db, 'projects', projectId, 'comments', commentId), {
      resolved,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}/comments/${commentId}`);
  }
}

export async function listMembers(projectId: string, ownerId: string): Promise<ProjectMemberDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'members'), where('ownerId', '==', ownerId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectMemberDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/members`);
  }
}

export async function saveMember(projectId: string, memberUid: string, data: Omit<ProjectMemberDoc, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'projects', projectId, 'members', memberUid), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/members/${memberUid}`);
  }
}

// Marketplace
export async function listActiveMarketplace(): Promise<MarketplaceListingDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'marketplace'), where('status', '==', 'active'), limit(60)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceListingDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'marketplace');
  }
}

export async function publishToMarketplace(listingId: string, data: Omit<MarketplaceListingDoc, 'id' | 'createdAt' | 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'marketplace', listingId), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `marketplace/${listingId}`);
  }
}

export async function listMarketplaceReviews(listingId: string): Promise<MarketplaceReviewDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'marketplace', listingId, 'reviews'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketplaceReviewDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `marketplace/${listingId}/reviews`);
  }
}

export async function addMarketplaceReview(
  listingId: string,
  review: Omit<MarketplaceReviewDoc, 'id' | 'createdAt'>,
  currentSum: number,
  currentCount: number
) {
  const revId = makeId('rev');
  try {
    await setDoc(doc(db, 'marketplace', listingId, 'reviews', revId), {
      ...review,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'marketplace', listingId), {
      ratingSum: currentSum + review.rating,
      ratingCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `marketplace/${listingId}/reviews/${revId}`);
  }
}

export async function createOrder(orderId: string, data: Omit<OrderDoc, 'id' | 'createdAt'>) {
  try {
    await setDoc(doc(db, 'orders', orderId), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function listUserOrders(uid: string): Promise<OrderDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), where('buyerId', '==', uid), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function listSellerOrders(uid: string): Promise<OrderDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), where('sellerId', '==', uid), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function listCreditTransactions(uid: string): Promise<CreditTxDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'creditTransactions'), where('userId', '==', uid), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CreditTxDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'creditTransactions');
  }
}

export async function writeAuditLog(entry: Omit<AuditLogDoc, 'id' | 'createdAt'>) {
  const logId = makeId('log');
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      ...entry,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${logId}`);
  }
}

// Admin queries
export async function adminListUsers(): Promise<UserAccount[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserAccount);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUser(uid: string, patch: Partial<UserAccount>) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminListAuditLogs(): Promise<AuditLogDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'auditLogs'), limit(80)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

export async function adminModerateListing(listingId: string, status: MarketplaceListingDoc['status']) {
  try {
    await updateDoc(doc(db, 'marketplace', listingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `marketplace/${listingId}`);
  }
}
