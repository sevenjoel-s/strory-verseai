import 'dotenv/config';
import express from 'express';
import path from 'path';
import Stripe from 'stripe';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './server/auth.ts';
import {
  AiServiceError,
  applyEditorialAction,
  generateChapterProse,
  generateComicOrMangaPageScript,
  generateIllustrationImage,
  generateMarketingCopy,
  generateProjectBlueprint,
  generateSpeechAudio,
  translateContent,
} from './server/ai.ts';
import {
  buildDocxBuffer,
  buildEpub3Buffer,
  buildHtmlBook,
  buildPdfBuffer,
  computeSpineWidthInches,
  mergeWavDataUrls,
} from './server/exports.ts';
import { cancelUserJob, createJob, getUserJobs, updateJob } from './server/jobs.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Simple in-memory per-UID rate limiter for AI endpoints
const rateBucket = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(uid: string, limit = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBucket.get(uid);
  if (!entry || entry.resetAt < now) {
    rateBucket.set(uid, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

// Stripe webhook needs raw body if STRIPE_WEBHOOK_SECRET is configured
app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripeKey || !webhookSecret) {
    res.status(503).json({
      error: 'Stripe webhook credentials are not configured in environment variables.',
    });
    return;
  }

  try {
    const stripe = new Stripe(stripeKey);
    const sig = req.headers['stripe-signature'];
    if (!sig || typeof sig !== 'string') {
      res.status(400).send('Missing Stripe signature header');
      return;
    }
    const event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    console.log(`Verified Stripe webhook event: ${event.type}`);
    res.json({ received: true, type: event.type });
  } catch (err) {
    console.error('Stripe webhook verification error:', err);
    res.status(400).send(`Webhook Error: ${err instanceof Error ? err.message : 'Invalid signature'}`);
  }
});

app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  });
});

// Job listing & cancellation
app.get('/api/jobs', requireAuth, (req: AuthRequest, res) => {
  res.json({ jobs: getUserJobs(req.user!.uid) });
});

app.post('/api/jobs/:jobId/cancel', requireAuth, (req: AuthRequest, res) => {
  const job = cancelUserJob(req.user!.uid, req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  res.json({ job });
});

// 1. Universal Project Blueprint Generator
const blueprintSchema = z.object({
  prompt: z.string().min(4).max(4000),
  format: z.string().optional(),
  genre: z.string().optional(),
  language: z.string().optional(),
  targetChapters: z.number().int().min(2).max(24).optional(),
  ageCategory: z.string().optional(),
});

app.post('/api/ai/plan-project', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded. Please pause briefly.' });
    return;
  }
  const parsed = blueprintSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid project idea input.', details: parsed.error.flatten() });
    return;
  }

  const job = createJob(req.user!.uid, 'story_blueprint', 3);
  updateJob(job.id, { currentStage: 'Planning story bible, characters & chapters', completedSteps: 1 });
  try {
    const blueprint = await generateProjectBlueprint(parsed.data);
    updateJob(job.id, { status: 'completed', currentStage: 'Blueprint ready', completedSteps: 3 });
    res.json({ blueprint, jobId: job.id });
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'PLAN_FAILED', 'Blueprint generation failed.');
    updateJob(job.id, { status: 'failed', currentStage: 'Failed', error: e.message });
    res.status(e.status).json({ error: e.message, code: e.code, requiresPaidKey: e.requiresPaidKey });
  }
});

// 2. Chapter Prose Generator
const chapterSchema = z.object({
  projectId: z.string().optional(),
  projectTitle: z.string().min(1).max(200),
  genre: z.string().min(1).max(80),
  format: z.string().min(1).max(40),
  writingStyle: z.string().optional(),
  pov: z.string().optional(),
  tone: z.string().optional(),
  language: z.string().optional(),
  ageCategory: z.string().optional(),
  worldSummary: z.string().optional(),
  characterSummary: z.string().optional(),
  previousChapterSummary: z.string().optional(),
  chapterTitle: z.string().min(1).max(200),
  chapterSummary: z.string().min(1).max(4000),
  targetWords: z.number().int().min(150).max(2800).optional(),
});

app.post('/api/ai/generate-chapter', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = chapterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chapter parameters.' });
    return;
  }

  const job = createJob(req.user!.uid, 'chapter_generation', 2, parsed.data.projectId);
  updateJob(job.id, { currentStage: `Writing ${parsed.data.chapterTitle}`, completedSteps: 1 });
  try {
    const content = await generateChapterProse(parsed.data);
    updateJob(job.id, { status: 'completed', currentStage: 'Chapter complete', completedSteps: 2 });
    res.json({ content, wordCount: content.split(/\s+/).filter(Boolean).length, jobId: job.id });
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'CHAPTER_FAILED', 'Chapter generation failed.');
    updateJob(job.id, { status: 'failed', currentStage: 'Failed', error: e.message });
    res.status(e.status).json({ error: e.message, code: e.code });
  }
});

// 3. Editorial & Continuity Tools
const editSchema = z.object({
  action: z.enum([
    'rewrite',
    'expand',
    'shorten',
    'grammar',
    'dialogue',
    'tone',
    'descriptions',
    'summarize',
    'continuity',
    'titles',
  ]),
  text: z.string().min(1).max(40000),
  context: z.string().optional(),
  targetTone: z.string().optional(),
  language: z.string().optional(),
});

app.post('/api/ai/edit-text', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = editSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid editorial request.' });
    return;
  }
  try {
    const result = await applyEditorialAction(parsed.data);
    res.json({ result });
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'EDIT_FAILED', 'Editorial action failed.');
    res.status(e.status).json({ error: e.message, code: e.code });
  }
});

// 4. Multilingual Translation
const translateSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(50000),
  targetLanguage: z.string().min(2).max(60),
  preserveNames: z.boolean().optional(),
  adaptCulturalRefs: z.boolean().optional(),
  characterNames: z.array(z.string()).optional(),
});

app.post('/api/ai/translate', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = translateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid translation parameters.' });
    return;
  }
  try {
    const translated = await translateContent(parsed.data);
    res.json(translated);
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'TRANSLATE_FAILED', 'Translation failed.');
    res.status(e.status).json({ error: e.message, code: e.code });
  }
});

// 5. Comic & Manga Page Script Generator
const comicScriptSchema = z.object({
  projectTitle: z.string().min(1).max(200),
  format: z.enum(['comic', 'manga']),
  genre: z.string().min(1).max(80),
  mangaStyle: z.string().optional(),
  readingDirection: z.enum(['ltr', 'rtl']),
  layoutType: z.enum(['2-panel', '3-panel', '4-panel', '6-panel', '9-panel', 'manga-dynamic']),
  pageNumber: z.number().int().min(1).max(500),
  sceneIdea: z.string().min(4).max(3000),
  characterSummary: z.string().optional(),
});

app.post('/api/ai/comic-script', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = comicScriptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid comic page request.' });
    return;
  }
  try {
    const script = await generateComicOrMangaPageScript(parsed.data);
    res.json(script);
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'COMIC_FAILED', 'Comic script generation failed.');
    res.status(e.status).json({ error: e.message, code: e.code });
  }
});

// 6. Illustration & Cover Image Generation (with optional character reference image)
const imageSchema = z.object({
  prompt: z.string().min(4).max(3000),
  style: z.string().min(2).max(80),
  aspectRatio: z.enum(['1:1', '3:4', '4:3', '9:16', '16:9']).default('3:4'),
  characterContext: z.string().optional(),
  referenceImageBase64: z.string().optional(),
  referenceMimeType: z.string().optional(),
});

app.post('/api/ai/generate-image', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = imageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid illustration prompt.' });
    return;
  }
  const job = createJob(req.user!.uid, 'illustration_generation', 2);
  updateJob(job.id, { currentStage: 'Rendering original illustration', completedSteps: 1 });
  try {
    const result = await generateIllustrationImage(parsed.data);
    updateJob(job.id, { status: 'completed', currentStage: 'Artwork ready', completedSteps: 2 });
    res.json({ ...result, jobId: job.id });
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'IMAGE_FAILED', 'Image generation failed.');
    updateJob(job.id, { status: 'failed', currentStage: 'Requires paid Gemini key or failed', error: e.message });
    res.status(e.status).json({
      error: e.message,
      code: e.code,
      requiresPaidKey: Boolean(e.requiresPaidKey),
    });
  }
});

// 7. Audiobook Narration TTS
const audioSchema = z.object({
  text: z.string().min(2).max(15000),
  voiceName: z.enum(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']).default('Kore'),
  style: z.string().optional(),
  dualSpeaker: z.boolean().optional(),
});

app.post('/api/ai/generate-audio', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = audioSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid audiobook narration request.' });
    return;
  }
  const job = createJob(req.user!.uid, 'audiobook_generation', 2);
  updateJob(job.id, { currentStage: 'Synthesizing narration audio', completedSteps: 1 });
  try {
    const audio = await generateSpeechAudio(parsed.data);
    updateJob(job.id, { status: 'completed', currentStage: 'Audio ready', completedSteps: 2 });
    res.json({ ...audio, jobId: job.id });
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'TTS_FAILED', 'Audio narration failed.');
    updateJob(job.id, { status: 'failed', currentStage: 'Failed', error: e.message });
    res.status(e.status).json({ error: e.message, code: e.code });
  }
});

// 8. Marketing Copy Generator
const marketingSchema = z.object({
  title: z.string().min(1).max(200),
  subtitle: z.string().optional(),
  genre: z.string().min(1).max(80),
  authorName: z.string().optional(),
  outline: z.string().optional(),
  platform: z.string().min(1).max(80),
  campaignType: z.string().min(1).max(80),
  tone: z.string().min(1).max(80),
  language: z.string().min(1).max(60),
});

app.post('/api/ai/marketing', requireAuth, async (req: AuthRequest, res) => {
  if (!checkRateLimit(req.user!.uid)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = marketingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid marketing request.' });
    return;
  }
  try {
    const asset = await generateMarketingCopy(parsed.data);
    res.json(asset);
  } catch (err) {
    const e = err instanceof AiServiceError ? err : new AiServiceError(500, 'MARKETING_FAILED', 'Marketing generation failed.');
    res.status(e.status).json({ error: e.message, code: e.code });
  }
});

// 9. Real Publishing Export Endpoints (EPUB 3, PDF, Print-Ready PDF, DOCX, HTML, WAV Merge)
const exportSchema = z.object({
  format: z.enum(['epub', 'pdf', 'print-pdf', 'docx', 'html']),
  trimSize: z.enum(['6x9', '5.5x8.5', '8.5x11', '5x8', 'comic-6.625x10.25']).optional(),
  authorBio: z.string().optional(),
  watermarkNotice: z.string().optional(),
  project: z.any(),
  chapters: z.array(z.any()).default([]),
  comicPages: z.array(z.any()).default([]),
});

app.post('/api/export/book', requireAuth, async (req: AuthRequest, res) => {
  const parsed = exportSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.project?.title) {
    res.status(400).json({ error: 'Valid project data is required for export.' });
    return;
  }

  const { format, trimSize, authorBio, watermarkNotice, project, chapters, comicPages } = parsed.data;
  try {
    if (format === 'epub') {
      const { buffer, fileName, validated } = await buildEpub3Buffer({
        project,
        chapters,
        authorBio,
        watermarkNotice,
      });
      res.setHeader('Content-Type', 'application/epub+zip');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Epub-Validated', validated ? 'true' : 'false');
      res.send(buffer);
      return;
    }

    if (format === 'pdf' || format === 'print-pdf') {
      const { buffer, fileName } = await buildPdfBuffer({
        project,
        chapters,
        comicPages,
        trimSize,
        printReady: format === 'print-pdf',
        authorBio,
        watermarkNotice,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(buffer);
      return;
    }

    if (format === 'docx') {
      const { buffer, fileName } = await buildDocxBuffer({
        project,
        chapters,
        authorBio,
      });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(buffer);
      return;
    }

    const { html, fileName } = buildHtmlBook({ project, chapters, authorBio });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(html);
  } catch (err) {
    console.error('Export failed:', err);
    res.status(500).json({ error: 'Failed to assemble publishing file.' });
  }
});

app.post('/api/export/spine-calc', (req, res) => {
  const pageCount = Number(req.body?.pageCount || 120);
  const paperType = (req.body?.paperType || 'white') as 'white' | 'cream' | 'color';
  res.json({
    spineWidthInches: computeSpineWidthInches(pageCount, paperType),
    pageCount,
    paperType,
  });
});

app.post('/api/export/merge-audio', requireAuth, (req: AuthRequest, res) => {
  const tracks = Array.isArray(req.body?.audioDataUrls) ? req.body.audioDataUrls : [];
  if (tracks.length === 0) {
    res.status(400).json({ error: 'Provide at least one generated WAV chapter to merge.' });
    return;
  }
  try {
    const merged = mergeWavDataUrls(tracks);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Disposition', 'attachment; filename="story-verse-audiobook.wav"');
    res.send(merged);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to merge audio.' });
  }
});

// 10. Real Stripe Checkout Session Endpoint (with honest config check)
const checkoutSchema = z.object({
  mode: z.enum(['subscription', 'credits', 'marketplace']),
  planId: z.enum(['pro', 'author', 'publisher']).optional(),
  billingCycle: z.enum(['monthly', 'annual']).optional(),
  creditPack: z.enum(['pack_100', 'pack_500']).optional(),
  listingTitle: z.string().optional(),
  amountCents: z.number().int().min(50).optional(),
});

app.post('/api/billing/create-checkout-session', requireAuth, async (req: AuthRequest, res) => {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    res.status(503).json({
      configured: false,
      error:
        'Stripe payment processing requires STRIPE_SECRET_KEY in environment secrets. Transactions cannot be simulated without live Stripe credentials.',
    });
    return;
  }

  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid checkout parameters.' });
    return;
  }

  try {
    const stripe = new Stripe(stripeKey);
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const data = parsed.data;

    let unitAmount = 1900;
    let name = 'Story Verse AI Pro Plan';
    let checkoutMode: 'payment' | 'subscription' = 'payment';

    if (data.mode === 'subscription' && data.planId) {
      const prices: Record<string, { monthly: number; annual: number; label: string }> = {
        pro: { monthly: 1900, annual: 18000, label: 'Story Verse AI — Pro Plan' },
        author: { monthly: 3900, annual: 37200, label: 'Story Verse AI — Author Plan' },
        publisher: { monthly: 9900, annual: 94800, label: 'Story Verse AI — Publisher Plan' },
      };
      const tier = prices[data.planId];
      unitAmount = data.billingCycle === 'annual' ? tier.annual : tier.monthly;
      name = `${tier.label} (${data.billingCycle || 'monthly'})`;
      checkoutMode = 'subscription';
    } else if (data.mode === 'credits') {
      unitAmount = data.creditPack === 'pack_500' ? 2900 : 900;
      name = data.creditPack === 'pack_500' ? '500 AI Creation Credits' : '100 AI Creation Credits';
    } else if (data.mode === 'marketplace') {
      unitAmount = data.amountCents || 999;
      name = data.listingTitle || 'Story Verse Marketplace Item';
    }

    const session = await stripe.checkout.sessions.create({
      mode: checkoutMode,
      customer_email: req.user!.email,
      line_items: [
        {
          price_data: {
            currency: 'usd',
            unit_amount: unitAmount,
            product_data: { name },
            ...(checkoutMode === 'subscription'
              ? { recurring: { interval: data.billingCycle === 'annual' ? 'year' : 'month' } }
              : {}),
          },
          quantity: 1,
        },
      ],
      success_url: `${baseUrl}/?checkout=success`,
      cancel_url: `${baseUrl}/?checkout=cancelled`,
      metadata: {
        uid: req.user!.uid,
        checkoutType: data.mode,
      },
    });

    res.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error('Stripe checkout error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Stripe checkout failed.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Story Verse AI server listening on port ${PORT}`);
  });
}

startServer();
