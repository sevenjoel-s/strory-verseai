export type UserRole = 'user' | 'pro_author' | 'publisher' | 'administrator';
export type SubscriptionPlan = 'free' | 'pro' | 'author' | 'publisher' | 'enterprise';
export type ProjectFormat = 'novel' | 'comic' | 'manga' | 'childrens' | 'illustrated';
export type ProjectStatus = 'draft' | 'generating' | 'ready' | 'published' | 'archived';
export type ProjectVisibility = 'private' | 'team' | 'public';
export type ReadingDirection = 'ltr' | 'rtl';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  plan: SubscriptionPlan;
  credits: number;
  suspended: boolean;
  authorBio?: string;
  authorWebsite?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CoverConfig {
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  fontFamily: 'serif' | 'sans' | 'mono';
  layout: 'classic' | 'centered' | 'split' | 'dramatic';
  backBlurb: string;
  spineText: string;
  publisherImprint: string;
  dedication: string;
  acknowledgments: string;
  trimSize: '6x9' | '5.5x8.5' | '8.5x11' | '5x8' | 'comic-6.625x10.25';
  pageCountEstimate: number;
  paperType: 'white' | 'cream' | 'color';
}

export interface StoryProject {
  id: string;
  ownerId: string;
  ownerName?: string;
  title: string;
  subtitle?: string;
  format: ProjectFormat;
  genre: string;
  targetAudience?: string;
  writingStyle?: string;
  pov?: string;
  tone?: string;
  language?: string;
  readingLevel?: string;
  ageCategory?: string;
  readingDirection?: ReadingDirection;
  status: ProjectStatus;
  visibility: ProjectVisibility;
  seriesName?: string;
  seriesOrder?: number;
  authorName?: string;
  isbn?: string;
  coverImageUrl?: string;
  coverConfig?: CoverConfig;
  prompt?: string;
  outline?: string;
  wordCount?: number;
  chapterCount?: number;
  illustrationCount?: number;
  progressStage?: string;
  memberIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChapterDoc {
  id: string;
  ownerId: string;
  projectId: string;
  order: number;
  title: string;
  summary?: string;
  content: string;
  wordCount?: number;
  status: 'planned' | 'draft' | 'reviewed' | 'approved';
  illustrationUrl?: string;
  translatedLanguage?: string;
  translatedTitle?: string;
  translatedContent?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ComicBubble {
  id: string;
  type: 'speech' | 'thought' | 'caption' | 'sfx';
  speaker?: string;
  text: string;
  x: number;
  y: number;
}

export interface ComicPanel {
  id: string;
  order: number;
  colSpan: number;
  rowSpan: number;
  borderStyle: 'solid' | 'bold' | 'borderless' | 'jagged';
  scenePrompt: string;
  cameraAngle?: string;
  backgroundDesc?: string;
  imageUrl?: string;
  bubbles: ComicBubble[];
}

export interface ComicPageDoc {
  id: string;
  ownerId: string;
  projectId: string;
  pageNumber: number;
  layoutType: '2-panel' | '3-panel' | '4-panel' | '6-panel' | '9-panel' | 'manga-dynamic' | 'custom';
  readingDirection: ReadingDirection;
  panels: ComicPanel[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CharacterSheetDoc {
  id: string;
  ownerId: string;
  projectId: string;
  name: string;
  age?: string;
  role?: string;
  bio?: string;
  personality?: string;
  appearance?: string;
  hair?: string;
  eyes?: string;
  skin?: string;
  clothing?: string;
  accessories?: string;
  bodyType?: string;
  expressions?: string;
  poses?: string;
  relationships?: string;
  development?: string;
  referenceImageUrl?: string;
  approved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorldBibleDoc {
  id: string;
  ownerId: string;
  projectId: string;
  name: string;
  description?: string;
  kingdoms?: string;
  cities?: string;
  cultures?: string;
  history?: string;
  magicOrTechSystem?: string;
  organizations?: string;
  languages?: string;
  politicalStructures?: string;
  importantEvents?: string;
  locations?: Array<{ name: string; region: string; description: string }>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IllustrationDoc {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  prompt?: string;
  style: string;
  aspectRatio?: string;
  category?: string;
  imageUrl: string;
  sourceType: 'ai' | 'uploaded';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AudiobookChapterDoc {
  id: string;
  ownerId: string;
  projectId: string;
  chapterId: string;
  chapterTitle: string;
  voiceName: string;
  style?: string;
  language?: string;
  speed?: number;
  audioDataUrl: string;
  status: 'ready' | 'failed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublishingExportDoc {
  id: string;
  ownerId: string;
  projectId: string;
  format: string;
  trimSize?: string;
  fileName: string;
  byteSize: number;
  status: 'completed' | 'failed';
  createdAt?: unknown;
}

export interface ProjectVersionDoc {
  id: string;
  ownerId: string;
  projectId: string;
  label: string;
  wordCount: number;
  chaptersCount: number;
  snapshotText: string;
  createdAt?: unknown;
}

export interface MarketingAssetDoc {
  id: string;
  ownerId: string;
  projectId: string;
  platform: string;
  campaignType: string;
  tone?: string;
  language?: string;
  title: string;
  body: string;
  createdAt?: unknown;
}

export interface ProjectCommentDoc {
  id: string;
  ownerId: string;
  authorId: string;
  authorName: string;
  projectId: string;
  chapterId?: string;
  body: string;
  resolved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectMemberDoc {
  id: string;
  ownerId: string;
  projectId: string;
  userId: string;
  email?: string;
  displayName: string;
  role: 'owner' | 'administrator' | 'author' | 'editor' | 'illustrator' | 'reviewer' | 'viewer';
  taskNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarketplaceListingDoc {
  id: string;
  sellerId: string;
  sellerName: string;
  projectId?: string;
  category: 'book' | 'comic' | 'manga' | 'childrens' | 'template' | 'illustration';
  title: string;
  description: string;
  genre?: string;
  priceCents: number;
  currency?: string;
  previewText?: string;
  coverImageUrl?: string;
  rightsConfirmed: boolean;
  status: 'active' | 'flagged' | 'removed';
  ratingSum?: number;
  ratingCount?: number;
  downloadsCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarketplaceReviewDoc {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface OrderDoc {
  id: string;
  buyerId: string;
  sellerId: string;
  listingId: string;
  itemTitle: string;
  amountCents: number;
  currency: string;
  paymentProvider: 'free' | 'stripe';
  status: 'completed' | 'pending' | 'cancelled';
  createdAt?: unknown;
}

export interface NotificationDoc {
  id: string;
  userId: string;
  type: 'generation' | 'export' | 'billing' | 'security' | 'team';
  title: string;
  message: string;
  read: boolean;
  createdAt?: unknown;
}

export interface CreditTxDoc {
  id: string;
  userId: string;
  delta: number;
  reason: string;
  jobType: string;
  projectId?: string;
  createdAt?: unknown;
}

export interface AuditLogDoc {
  id: string;
  actorId: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: string;
  createdAt?: unknown;
}

export interface ServerAiJob {
  id: string;
  userId: string;
  projectId?: string;
  type: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  currentStage: string;
  completedSteps: number;
  totalSteps: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
}
