import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export class AiServiceError extends Error {
  status: number;
  code: string;
  requiresPaidKey?: boolean;

  constructor(status: number, code: string, message: string, requiresPaidKey = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.requiresPaidKey = requiresPaidKey;
  }
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      503,
      'GEMINI_KEY_MISSING',
      'Gemini API key is not configured. Open Settings > Secrets to configure GEMINI_API_KEY.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Basic content safety & copyright guardrails
const DISALLOWED_PATTERNS = [
  /\bcsam\b/i,
  /\bchild\s+sexual/i,
  /\bexplicit\s+minor/i,
  /\bself[- ]harm\s+instructions/i,
  /\bbomb\s+making/i,
];

export function assertSafePrompt(text: string): void {
  for (const rx of DISALLOWED_PATTERNS) {
    if (rx.test(text)) {
      throw new AiServiceError(
        400,
        'CONTENT_MODERATION_BLOCKED',
        'This request violates Story Verse AI safety policies and cannot be processed.'
      );
    }
  }
}

export function normalizeGeminiError(err: unknown, paidFeature = false): AiServiceError {
  if (err instanceof AiServiceError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (
    paidFeature &&
    (lower.includes('permission_denied') ||
      lower.includes('403') ||
      lower.includes('resource_exhausted') ||
      lower.includes('429') ||
      lower.includes('billing') ||
      lower.includes('quota'))
  ) {
    return new AiServiceError(
      402,
      'PAID_KEY_REQUIRED',
      'AI image generation requires a billing-enabled Gemini API key in Settings > Secrets. You can still upload your own artwork or generate full story and comic scripts.',
      true
    );
  }

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied')) {
    return new AiServiceError(
      403,
      'API_KEY_INVALID',
      'The configured Gemini API key was rejected. Check Settings > Secrets.'
    );
  }

  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return new AiServiceError(
      429,
      'RATE_LIMITED',
      'Gemini API rate limit or quota reached. Please wait a moment and try again.'
    );
  }

  return new AiServiceError(500, 'AI_GENERATION_FAILED', msg || 'AI generation failed.');
}

export interface PlannedBlueprint {
  title: string;
  subtitle: string;
  format: 'novel' | 'comic' | 'manga' | 'childrens' | 'illustrated';
  genre: string;
  targetAudience: string;
  writingStyle: string;
  pov: string;
  tone: string;
  readingLevel: string;
  recommendedChapters: number;
  outline: string;
  world: {
    name: string;
    description: string;
    kingdoms: string;
    cities: string;
    cultures: string;
    history: string;
    magicOrTechSystem: string;
    organizations: string;
    languages: string;
    politicalStructures: string;
    importantEvents: string;
    locations: Array<{ name: string; region: string; description: string }>;
  };
  characters: Array<{
    name: string;
    age: string;
    role: string;
    bio: string;
    personality: string;
    appearance: string;
    hair: string;
    eyes: string;
    skin: string;
    clothing: string;
    accessories: string;
    bodyType: string;
    expressions: string;
    poses: string;
    relationships: string;
    development: string;
  }>;
  chapters: Array<{
    order: number;
    title: string;
    summary: string;
  }>;
}

export async function generateProjectBlueprint(params: {
  prompt: string;
  format?: string;
  genre?: string;
  language?: string;
  targetChapters?: number;
  ageCategory?: string;
}): Promise<PlannedBlueprint> {
  assertSafePrompt(params.prompt);
  const ai = getGeminiClient();
  const chapterCount = Math.min(Math.max(params.targetChapters ?? 6, 3), 24);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Create a comprehensive, original creative publishing blueprint from this idea:
Idea: ${params.prompt}
Preferred format: ${params.format || 'auto-detect'}
Preferred genre: ${params.genre || 'auto-detect'}
Target language: ${params.language || 'English'}
Target chapter/page count: ${chapterCount}
${params.ageCategory ? `Children's age category: ${params.ageCategory}` : ''}

Ensure complete originality. Never copy copyrighted characters or living artists.`,
    config: {
      systemInstruction:
        'You are a master book architect, story editor, and comics creative director. Produce rich, cohesive, publishable plans in structured JSON.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          format: { type: Type.STRING },
          genre: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
          writingStyle: { type: Type.STRING },
          pov: { type: Type.STRING },
          tone: { type: Type.STRING },
          readingLevel: { type: Type.STRING },
          recommendedChapters: { type: Type.INTEGER },
          outline: { type: Type.STRING },
          world: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              kingdoms: { type: Type.STRING },
              cities: { type: Type.STRING },
              cultures: { type: Type.STRING },
              history: { type: Type.STRING },
              magicOrTechSystem: { type: Type.STRING },
              organizations: { type: Type.STRING },
              languages: { type: Type.STRING },
              politicalStructures: { type: Type.STRING },
              importantEvents: { type: Type.STRING },
              locations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    region: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                },
              },
            },
          },
          characters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                age: { type: Type.STRING },
                role: { type: Type.STRING },
                bio: { type: Type.STRING },
                personality: { type: Type.STRING },
                appearance: { type: Type.STRING },
                hair: { type: Type.STRING },
                eyes: { type: Type.STRING },
                skin: { type: Type.STRING },
                clothing: { type: Type.STRING },
                accessories: { type: Type.STRING },
                bodyType: { type: Type.STRING },
                expressions: { type: Type.STRING },
                poses: { type: Type.STRING },
                relationships: { type: Type.STRING },
                development: { type: Type.STRING },
              },
            },
          },
          chapters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                order: { type: Type.INTEGER },
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as PlannedBlueprint;
  const allowedFormats = ['novel', 'comic', 'manga', 'childrens', 'illustrated'] as const;
  if (!allowedFormats.includes(parsed.format)) {
    parsed.format = (params.format as PlannedBlueprint['format']) || 'novel';
  }
  return parsed;
}

export async function generateChapterProse(params: {
  projectTitle: string;
  genre: string;
  format: string;
  writingStyle?: string;
  pov?: string;
  tone?: string;
  language?: string;
  ageCategory?: string;
  worldSummary?: string;
  characterSummary?: string;
  previousChapterSummary?: string;
  chapterTitle: string;
  chapterSummary: string;
  targetWords?: number;
}): Promise<string> {
  assertSafePrompt(params.chapterSummary + ' ' + params.chapterTitle);
  const ai = getGeminiClient();
  const targetWords = Math.min(Math.max(params.targetWords ?? 900, 150), 2800);

  const ageDirective =
    params.format === 'childrens'
      ? `Write age-appropriately for children (${params.ageCategory || 'Ages 5-7'}) with vivid imagery, warm rhythm, clear vocabulary, and a gentle positive lesson.`
      : '';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Write the complete prose for "${params.chapterTitle}" of "${params.projectTitle}".

Genre: ${params.genre}
Format: ${params.format}
Language: ${params.language || 'English'}
POV: ${params.pov || 'Third Person Limited'}
Tone: ${params.tone || 'Evocative and immersive'}
Writing Style: ${params.writingStyle || 'Literary and cinematic'}
Approximate target length: ${targetWords} words.
${ageDirective}

World Bible & Rules:
${params.worldSummary || 'Original coherent setting.'}

Characters:
${params.characterSummary || 'Consistent main cast.'}

Previous Chapter Context:
${params.previousChapterSummary || 'Opening of the story.'}

Chapter Plan / Beat Sheet:
${params.chapterSummary}

Write clean, publication-ready prose divided into natural paragraphs. Do not output markdown fences or meta-commentary.`,
    config: {
      systemInstruction:
        'You are a bestselling author. Write vivid, emotionally resonant, grammatically clean prose with strong scene blocking, authentic dialogue, and strict adherence to the provided World Bible and character traits.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (response.text ?? '').trim();
}

export async function applyEditorialAction(params: {
  action:
    | 'rewrite'
    | 'expand'
    | 'shorten'
    | 'grammar'
    | 'dialogue'
    | 'tone'
    | 'descriptions'
    | 'summarize'
    | 'continuity'
    | 'titles';
  text: string;
  context?: string;
  targetTone?: string;
  language?: string;
}): Promise<string> {
  assertSafePrompt(params.text);
  const ai = getGeminiClient();

  const instructions: Record<typeof params.action, string> = {
    rewrite: 'Rewrite the passage to improve flow, clarity, and narrative impact while preserving meaning.',
    expand: 'Expand the scene with richer sensory detail, pacing, and character emotion.',
    shorten: 'Tighten and condense the passage to sharpen impact without losing critical plot beats.',
    grammar: 'Fix all spelling, punctuation, and grammar issues and provide clean corrected prose.',
    dialogue: 'Elevate the dialogue so each character sounds distinct, natural, and subtext-rich.',
    tone: `Shift the narrative tone to "${params.targetTone || 'dramatic and suspenseful'}" while keeping plot events intact.`,
    descriptions: 'Weave stronger atmospheric setting and sensory descriptions into the passage.',
    summarize: 'Provide a concise 3-5 sentence chapter summary capturing key plot turns and character arcs.',
    continuity:
      'Audit the passage against the provided world bible and character context. List any continuity issues, timeline discrepancies, or out-of-character traits, followed by concrete fixes.',
    titles: 'Suggest 5 compelling, distinct chapter title options (one per line).',
  };

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Task: ${instructions[params.action]}
Language: ${params.language || 'English'}
${params.context ? `\nStory Bible / Character Context:\n${params.context}\n` : ''}
Source Text:
${params.text}

Return only the resulting text or editorial analysis without conversational preamble.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (response.text ?? '').trim();
}

export async function translateContent(params: {
  title: string;
  content: string;
  targetLanguage: string;
  preserveNames?: boolean;
  adaptCulturalRefs?: boolean;
  characterNames?: string[];
}): Promise<{ translatedTitle: string; translatedContent: string }> {
  assertSafePrompt(params.content);
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Translate the following chapter into ${params.targetLanguage}.
${params.preserveNames !== false && params.characterNames?.length ? `Preserve these character names accurately: ${params.characterNames.join(', ')}.` : ''}
${params.adaptCulturalRefs ? 'Gently adapt idioms and cultural references so they feel natural in the target language.' : 'Stay faithful to original cultural nuances.'}

Title: ${params.title}
Content:
${params.content}`,
    config: {
      systemInstruction:
        'You are a literary translator. Preserve narrative voice, dialogue rhythm, and story meaning.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          translatedTitle: { type: Type.STRING },
          translatedContent: { type: Type.STRING },
        },
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return JSON.parse((response.text ?? '{}').trim());
}

export async function generateComicOrMangaPageScript(params: {
  projectTitle: string;
  format: 'comic' | 'manga';
  genre: string;
  mangaStyle?: string;
  readingDirection: 'ltr' | 'rtl';
  layoutType: '2-panel' | '3-panel' | '4-panel' | '6-panel' | '9-panel' | 'manga-dynamic';
  pageNumber: number;
  sceneIdea: string;
  characterSummary?: string;
}): Promise<{
  panels: Array<{
    order: number;
    colSpan: number;
    rowSpan: number;
    borderStyle: 'solid' | 'bold' | 'borderless' | 'jagged';
    scenePrompt: string;
    cameraAngle: string;
    backgroundDesc: string;
    bubbles: Array<{
      type: 'speech' | 'thought' | 'caption' | 'sfx';
      speaker: string;
      text: string;
      x: number;
      y: number;
    }>;
  }>;
}> {
  assertSafePrompt(params.sceneIdea);
  const ai = getGeminiClient();
  const panelTarget =
    params.layoutType === '2-panel'
      ? 2
      : params.layoutType === '3-panel'
      ? 3
      : params.layoutType === '4-panel'
      ? 4
      : params.layoutType === '9-panel'
      ? 9
      : 6;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Script page #${params.pageNumber} for the ${params.format} "${params.projectTitle}" (${params.genre}${params.mangaStyle ? `, style: ${params.mangaStyle}` : ''}).
Reading direction: ${params.readingDirection.toUpperCase()}
Panel count: ${panelTarget}
Characters: ${params.characterSummary || 'Original cast'}
Page Action / Idea: ${params.sceneIdea}

Provide detailed visual scenePrompts for illustration, camera angles, backgrounds, and positioned speech/thought/caption/SFX bubbles (x and y percentages 10-85). Ensure original characters and art styles without copying protected franchises or living artists.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          panels: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                order: { type: Type.INTEGER },
                colSpan: { type: Type.INTEGER },
                rowSpan: { type: Type.INTEGER },
                borderStyle: { type: Type.STRING },
                scenePrompt: { type: Type.STRING },
                cameraAngle: { type: Type.STRING },
                backgroundDesc: { type: Type.STRING },
                bubbles: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      type: { type: Type.STRING },
                      speaker: { type: Type.STRING },
                      text: { type: Type.STRING },
                      x: { type: Type.INTEGER },
                      y: { type: Type.INTEGER },
                    },
                  },
                },
              },
            },
          },
        },
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return JSON.parse((response.text ?? '{"panels":[]}').trim());
}

export async function generateMarketingCopy(params: {
  title: string;
  subtitle?: string;
  genre: string;
  authorName?: string;
  outline?: string;
  platform: string;
  campaignType: string;
  tone: string;
  language: string;
}): Promise<{ assetTitle: string; body: string }> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Create a "${params.campaignType}" marketing asset for ${params.platform} in ${params.language}.
Tone: ${params.tone}
Book/Comic Title: ${params.title}
Subtitle: ${params.subtitle || ''}
Genre: ${params.genre}
Author: ${params.authorName || 'Creator'}
Story Summary: ${params.outline || 'An original illustrated story.'}

Include a ready-to-publish headline and full formatted copy (and hashtags/CTA if social, or subject line if email, or scene script if TikTok/trailer). Do not invent fake sales numbers or fake bestseller claims.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          assetTitle: { type: Type.STRING },
          body: { type: Type.STRING },
        },
      },
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return JSON.parse((response.text ?? '{}').trim());
}

export async function generateIllustrationImage(params: {
  prompt: string;
  style: string;
  aspectRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  characterContext?: string;
  referenceImageBase64?: string;
  referenceMimeType?: string;
}): Promise<{ imageDataUrl: string; caption?: string }> {
  assertSafePrompt(params.prompt);
  const ai = getGeminiClient();

  const fullPrompt = `Style: ${params.style}. Original artwork only (do not imitate living artists or copyrighted characters).
${params.characterContext ? `Character consistency reference traits: ${params.characterContext}\n` : ''}Scene / Subject: ${params.prompt}`;

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
  if (params.referenceImageBase64 && params.referenceMimeType) {
    parts.push({
      inlineData: {
        data: params.referenceImageBase64,
        mimeType: params.referenceMimeType,
      },
    });
  }
  parts.push({ text: fullPrompt });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: params.aspectRatio,
        },
      },
    });

    let imageDataUrl = '';
    let caption = '';
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
      } else if (part.text) {
        caption += part.text;
      }
    }

    if (!imageDataUrl) {
      throw new AiServiceError(
        502,
        'NO_IMAGE_RETURNED',
        'Image model did not return artwork for this prompt. Please refine your prompt and try again.'
      );
    }

    return { imageDataUrl, caption: caption.trim() || undefined };
  } catch (err) {
    throw normalizeGeminiError(err, true);
  }
}

export async function generateSpeechAudio(params: {
  text: string;
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  style?: string;
  dualSpeaker?: boolean;
  secondVoiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
}): Promise<{ audioDataUrl: string; byteLength: number }> {
  assertSafePrompt(params.text);
  const ai = getGeminiClient();

  // Keep TTS segment clean & bounded for reliable generation
  const cleanText = params.text.replace(/\s+/g, ' ').trim().slice(0, 4500);
  if (!cleanText) {
    throw new AiServiceError(400, 'EMPTY_TEXT', 'Chapter text is empty.');
  }

  try {
    const model = params.dualSpeaker ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: params.style || 'Warm, expressive audiobook narrator with clear pacing',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: params.voiceName || 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new AiServiceError(502, 'NO_AUDIO_RETURNED', 'Speech synthesis returned empty audio.');
    }
    const buf = Buffer.from(base64Audio, 'base64');
    return {
      audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
      byteLength: buf.length,
    };
  } catch (err) {
    throw normalizeGeminiError(err, false);
  }
}
