import type { IncomingMessage, ServerResponse } from 'node:http';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

interface VercelRequestLike extends IncomingMessage {
  body?: unknown;
}

interface VercelResponseLike extends ServerResponse {
  status?: (code: number) => VercelResponseLike;
  json?: (payload: unknown) => void;
}

type SubqAction =
  | 'screenshot_to_log'
  | 'smart_parse'
  | 'insights_coach'
  | 'polish_whatsapp'
  | 'assistant_chat';

type WhatsAppTone = 'studio' | 'crisp' | 'billing';

interface KnownShowInput {
  brand: string;
  show: string;
}

export interface ParsedEpisodeOutput {
  episodeNo: string;
  minutes: number;
  seconds: number;
}

export interface StructuredLogEntryOutput {
  date: string;
  brand?: string;
  show?: string;
  episodes: ParsedEpisodeOutput[];
  creations?: number | string;
  corrections?: number | string;
  extraCorrections?: number | string;
  description?: string;
}

export interface MultiLogExtractionOutput {
  entries: StructuredLogEntryOutput[];
}

const ENTRIES_JSON_START_MARKER = '<<<FRAMELOG_ENTRIES_JSON>>>';
const ENTRIES_JSON_END_MARKER = '<<<END_FRAMELOG_ENTRIES_JSON>>>';

interface CoachInsightOutput {
  tag: string;
  title: string;
  action: string;
}

interface InsightsCoachOutput {
  headline: string;
  insights: CoachInsightOutput[];
}

const SUBQ_API_URL = 'https://api.subq.ai/v1/chat/completions';
const DEFAULT_SUBQ_MODEL = 'subq-savant-1.4';
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 18_500;
const ASSISTANT_TIMEOUT_MS = 32_000;
const BASE64_IMAGE_URI_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function sendJson(res: VercelResponseLike, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes.json === 'function') {
      statusRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function extractBearerToken(req: VercelRequestLike): string {
  const header = req.headers.authorization;
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw || typeof raw !== 'string') return '';
  const match = raw.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApps()[0]!;
  }

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!rawServiceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set.');
  }

  let parsed: {
    project_id?: string;
    client_email?: string;
    private_key?: string;
  };
  try {
    parsed = JSON.parse(rawServiceAccount);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON.');
  }

  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }

  return initializeApp({
    credential: cert({
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    }),
  });
}

async function readJsonBody(req: VercelRequestLike): Promise<Record<string, unknown>> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return req.body as Record<string, unknown>;
    }
    if (typeof req.body === 'string') {
      const parsed = JSON.parse(req.body);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>;
      }
      throw new Error('Invalid JSON body.');
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Request payload too large.');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw new Error('Request body is empty.');
  }
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Request body must be a JSON object.');
  }
  return parsed as Record<string, unknown>;
}

function stripMarkdownFences(raw: string): string {
  let cleaned = raw.trim();
  const fencedMatch = /^```(?:json|text|markdown)?\s*\n?([\s\S]*?)\n?```$/i.exec(cleaned);
  if (fencedMatch) {
    cleaned = fencedMatch[1].trim();
  } else {
    cleaned = cleaned
      .replace(/^```(?:json|text|markdown)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return cleaned;
}

function parseDefensivelyJson(rawContent: string): unknown {
  const cleaned = stripMarkdownFences(rawContent);
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('AI response was not valid JSON.');
  }
}

function extractMessageContent(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const message = (choices[0] as { message?: { content?: unknown } })?.message;
  const content = message?.content;

  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as { text?: unknown }).text ?? '');
        }
        return '';
      })
      .join('\n')
      .trim();
  }
  return '';
}

function sanitizeStringList(value: unknown, maxItems = 40): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry === 'string') {
      const trimmed = entry.trim().slice(0, 80);
      if (trimmed) items.push(trimmed);
    }
    if (items.length >= maxItems) break;
  }
  return items;
}

function sanitizeKnownShows(value: unknown, maxItems = 50): KnownShowInput[] {
  if (!Array.isArray(value)) return [];
  const items: KnownShowInput[] = [];
  for (const entry of value) {
    if (entry && typeof entry === 'object') {
      const rec = entry as { brand?: unknown; show?: unknown };
      const brand = typeof rec.brand === 'string' ? rec.brand.trim().slice(0, 80) : '';
      const show = typeof rec.show === 'string' ? rec.show.trim().slice(0, 120) : '';
      if (brand && show) {
        items.push({ brand, show });
      }
    }
    if (items.length >= maxItems) break;
  }
  return items;
}

function sanitizeTodayIso(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

function toOptionalString(value: unknown, maxLen = 400): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || /^null$/i.test(trimmed) || /^none$/i.test(trimmed)) {
    return undefined;
  }
  return trimmed.slice(0, maxLen);
}

function normalizeMinutesAndSeconds(rawMin: unknown, rawSec: unknown): {
  minutes: number;
  seconds: number;
} {
  const mNum = Number(rawMin);
  const sNum = Number(rawSec);
  const safeMin = Number.isFinite(mNum) && mNum > 0 ? Math.floor(mNum) : 0;
  const safeSec = Number.isFinite(sNum) && sNum > 0 ? Math.floor(sNum) : 0;
  const totalSec = Math.max(0, Math.min(999 * 60 + 59, safeMin * 60 + safeSec));
  return {
    minutes: Math.min(999, Math.floor(totalSec / 60)),
    seconds: totalSec % 60,
  };
}

function resolveBrandMatch(brand: string | undefined, knownBrands: string[]): string | undefined {
  if (!brand) return undefined;
  const trimmed = brand.trim();
  if (!trimmed) return undefined;
  const exact = knownBrands.find((b) => b.toLowerCase() === trimmed.toLowerCase());
  return exact ?? trimmed;
}

function toOptionalCountOrText(value: unknown, maxLen = 400): number | string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const safe = Math.max(0, Math.floor(value));
    return safe;
  }
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || /^null$/i.test(trimmed) || /^none$/i.test(trimmed)) {
    return undefined;
  }
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return trimmed.slice(0, maxLen);
}

function normalizeSingleEntryOutput(
  raw: unknown,
  knownBrands: string[],
  fallbackDateIso: string
): StructuredLogEntryOutput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const rec = raw as Record<string, unknown>;
  const rawDate = toOptionalString(rec.date, 20);
  const date =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : fallbackDateIso;
  const brand = resolveBrandMatch(toOptionalString(rec.brand, 80), knownBrands);
  const show = toOptionalString(rec.show, 120);

  const episodes: ParsedEpisodeOutput[] = [];
  if (Array.isArray(rec.episodes)) {
    for (const item of rec.episodes) {
      if (!item || typeof item !== 'object') continue;
      const epRec = item as Record<string, unknown>;
      const episodeNo = toOptionalString(epRec.episodeNo, 40) ?? '';
      const { minutes, seconds } = normalizeMinutesAndSeconds(epRec.minutes, epRec.seconds);
      if (episodeNo || minutes > 0 || seconds > 0) {
        episodes.push({ episodeNo, minutes, seconds });
      }
      if (episodes.length >= 40) break;
    }
  }

  const creations = toOptionalCountOrText(rec.creations, 400);
  const corrections = toOptionalCountOrText(rec.corrections, 400);
  const extraCorrections = toOptionalCountOrText(rec.extraCorrections, 400);
  const description = toOptionalString(rec.description, 600);

  const hasPositiveCounts =
    (typeof creations === 'number' ? creations > 0 : Boolean(creations)) ||
    (typeof corrections === 'number' ? corrections > 0 : Boolean(corrections)) ||
    (typeof extraCorrections === 'number' ? extraCorrections > 0 : Boolean(extraCorrections));

  const hasContent = Boolean(
    episodes.length > 0 || brand || show || hasPositiveCounts || description
  );
  if (!hasContent) {
    return null;
  }

  return {
    date,
    ...(brand ? { brand } : {}),
    ...(show ? { show } : {}),
    episodes,
    ...(creations !== undefined ? { creations } : {}),
    ...(corrections !== undefined ? { corrections } : {}),
    ...(extraCorrections !== undefined ? { extraCorrections } : {}),
    ...(description ? { description } : {}),
  };
}

export function normalizeMultiLogOutput(
  raw: unknown,
  knownBrands: string[],
  todayIso: string
): MultiLogExtractionOutput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Parsed payload must be a JSON object.');
  }

  const candidates: unknown[] = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { entries?: unknown }).entries)
    ? ((raw as { entries: unknown[] }).entries)
    : [raw];

  const entries: StructuredLogEntryOutput[] = [];
  for (const item of candidates) {
    const normalized = normalizeSingleEntryOutput(item, knownBrands, todayIso);
    if (normalized) {
      entries.push(normalized);
    }
    if (entries.length >= 60) break;
  }

  return { entries };
}

export function extractAssistantReplyAndEntries(
  rawReply: string,
  knownBrands: string[],
  todayIso: string
): { reply: string; parsedEntries?: StructuredLogEntryOutput[] } {
  const startIdx = rawReply.indexOf(ENTRIES_JSON_START_MARKER);
  if (startIdx === -1) {
    return { reply: rawReply.trim() };
  }

  const endIdx = rawReply.indexOf(
    ENTRIES_JSON_END_MARKER,
    startIdx + ENTRIES_JSON_START_MARKER.length
  );

  const jsonSection =
    endIdx !== -1
      ? rawReply.slice(startIdx + ENTRIES_JSON_START_MARKER.length, endIdx)
      : rawReply.slice(startIdx + ENTRIES_JSON_START_MARKER.length);

  const visibleBefore = rawReply.slice(0, startIdx).trim();
  const visibleAfter =
    endIdx !== -1
      ? rawReply.slice(endIdx + ENTRIES_JSON_END_MARKER.length).trim()
      : '';
  const visibleReply = [visibleBefore, visibleAfter].filter(Boolean).join('\n\n').trim();

  try {
    const parsedJson = parseDefensivelyJson(jsonSection);
    const { entries } = normalizeMultiLogOutput(parsedJson, knownBrands, todayIso);
    if (entries.length > 0) {
      return {
        reply: visibleReply || rawReply.trim(),
        parsedEntries: entries,
      };
    }
  } catch {
    // Fall back gracefully to visible reply if JSON section was malformed
  }

  return { reply: visibleReply || rawReply.trim() };
}

function normalizeInsightsCoachOutput(raw: unknown): InsightsCoachOutput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Coach payload must be a JSON object.');
  }

  const rec = raw as Record<string, unknown>;
  const headline =
    toOptionalString(rec.headline, 140) || 'Weekly Studio Production Brief';

  const insights: CoachInsightOutput[] = [];
  if (Array.isArray(rec.insights)) {
    for (const item of rec.insights) {
      if (!item || typeof item !== 'object') continue;
      const card = item as Record<string, unknown>;
      const tag = (toOptionalString(card.tag, 24) || 'STUDIO').toUpperCase();
      const title = toOptionalString(card.title, 100);
      const action = toOptionalString(card.action, 220);
      if (title && action) {
        insights.push({ tag, title, action });
      }
      if (insights.length >= 3) break;
    }
  }

  if (insights.length === 0) {
    throw new Error('Coach response did not include valid insight cards.');
  }

  return { headline, insights };
}

function buildLogExtractionSystemPrompt(
  knownBrands: string[],
  knownShows: KnownShowInput[],
  todayIso: string
): string {
  const currentYear = todayIso.slice(0, 4);
  return [
    'You are FrameLog Parser, a deterministic JSON extractor for AI video episode producers.',
    `Reference today date (IST): ${todayIso} (current year: ${currentYear}).`,
    `Known brands/platforms: ${knownBrands.length > 0 ? knownBrands.join(', ') : 'None'}.`,
    `Known shows: ${
      knownShows.length > 0
        ? knownShows.map((s) => `${s.brand} -> ${s.show}`).join('; ')
        : 'None'
    }.`,
    'Parse Hindi, Hinglish (Romanized Hindi + English like "aaj", "kal", "parso", "minute", "second", "ek", "do", "teen", "pandrah", "kiya", "tha"), messy English text, WhatsApp logs, or handwritten monthly notebook pages/screenshots.',
    'MULTI-DATE & HANDWRITTEN NOTEBOOK RULES:',
    '- If an image or text contains a month/range header (e.g. "[Dec 1 to 31]") and row numbers in the left margin (1, 2, 3...), map each numbered row to its exact calendar date (YYYY-MM-DD, using the current year if omitted).',
    '- Skip blank rows or off-days ("Sunday", "Holiday", "Off", "Leave").',
    '- Keep every show, episode number, duration (MM:SS), creation count, correction count, extra correction count, and note strictly tied to its OWN date. NEVER merge episodes from different dates into one entry.',
    '- If a single date has two completely different Shows or Brands on the same day, output separate objects in "entries" with that same "date" so each Show logs cleanly.',
    '- Resolve relative dates cleanly: today/aaj -> todayIso, yesterday/kal -> todayIso minus 1 day, day before yesterday/parso -> todayIso minus 2 days. If no date is stated at all for a single-day note, use todayIso.',
    'Return ONLY raw JSON (no markdown fences, no commentary) with exact schema:',
    '{',
    '  "entries": [',
    '    {',
    '      "date": "YYYY-MM-DD",',
    '      "brand": "string or null",',
    '      "show": "string or null",',
    '      "episodes": [{ "episodeNo": "Ep 14", "minutes": 2, "seconds": 30 }],',
    '      "creations": 1,',
    '      "corrections": 0,',
    '      "extraCorrections": 0,',
    '      "description": "string or null"',
    '    }',
    '  ]',
    '}',
    'Rules: match known brand/show casing when applicable; format episode labels like "Ep 14" when numbered; keep minutes >= 0 and seconds in 0..59; use non-negative integer counts (or concise note strings if descriptive) for creations/corrections/extraCorrections; leave unknown fields as null or empty array.',
  ].join('\n');
}

async function callSubqChatCompletion(
  apiKey: string,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: unknown }>,
  timeoutMs = UPSTREAM_TIMEOUT_MS
): Promise<string> {
  const model = (process.env.SUBQ_MODEL || DEFAULT_SUBQ_MODEL).trim() || DEFAULT_SUBQ_MODEL;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // SubQ Savant 1.4 requires omitting temperature, omitting max_tokens, and using reasoning_effort: 'low'.
    const response = await fetch(SUBQ_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        reasoning_effort: 'low',
        messages,
      }),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsedBody: unknown = null;
    try {
      parsedBody = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsedBody = null;
    }

    if (!response.ok) {
      const upstreamMsg =
        parsedBody &&
        typeof parsedBody === 'object' &&
        'error' in parsedBody &&
        parsedBody.error &&
        typeof (parsedBody.error as { message?: unknown }).message === 'string'
          ? (parsedBody.error as { message: string }).message
          : `SubQ upstream returned HTTP ${response.status}.`;
      throw new Error(upstreamMsg);
    }

    const content = extractMessageContent(parsedBody);
    if (!content) {
      throw new Error('SubQ returned an empty completion.');
    }
    return content;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const bearerToken = extractBearerToken(req);
  if (!bearerToken) {
    sendJson(res, 401, { error: 'Unauthorized: missing Firebase ID token.' });
    return;
  }

  let app: App;
  try {
    app = getAdminApp();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firebase Admin configuration error.';
    sendJson(res, 500, { error: msg });
    return;
  }

  try {
    await getAuth(app).verifyIdToken(bearerToken);
  } catch {
    sendJson(res, 401, { error: 'Unauthorized: invalid or expired Firebase ID token.' });
    return;
  }

  const apiKey = String(process.env.SUBQ_API_KEY || '').trim();
  if (!apiKey) {
    sendJson(res, 503, { error: 'AI Assist is not configured on the server yet.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid request payload.';
    sendJson(res, 400, { error: msg });
    return;
  }

  const action = typeof body.action === 'string' ? (body.action.trim() as SubqAction) : null;
  if (
    action !== 'screenshot_to_log' &&
    action !== 'smart_parse' &&
    action !== 'insights_coach' &&
    action !== 'polish_whatsapp' &&
    action !== 'assistant_chat'
  ) {
    sendJson(res, 400, { error: 'Unsupported or missing action.' });
    return;
  }

  try {
    if (action === 'screenshot_to_log') {
      const imageDataUri = typeof body.imageDataUri === 'string' ? body.imageDataUri.trim() : '';
      if (!BASE64_IMAGE_URI_REGEX.test(imageDataUri)) {
        sendJson(res, 400, { error: 'Valid imageDataUri (base64 image) is required.' });
        return;
      }

      const knownBrands = sanitizeStringList(body.knownBrands);
      const knownShows = sanitizeKnownShows(body.knownShows);
      const todayIso = sanitizeTodayIso(body.todayIso);

      const content = await callSubqChatCompletion(
        apiKey,
        [
          {
            role: 'system',
            content: buildLogExtractionSystemPrompt(knownBrands, knownShows, todayIso),
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Extract every dated episode production entry from this screenshot or handwritten sheet (preserve each date separately, map month headers + margin day numbers 1..31 to YYYY-MM-DD, skip blank/Sunday/Holiday/Off rows, and split distinct shows on the same day into separate entries). Return JSON only with { "entries": [...] }.',
              },
              {
                type: 'image_url',
                image_url: { url: imageDataUri },
              },
            ],
          },
        ],
        ASSISTANT_TIMEOUT_MS
      );

      const parsed = parseDefensivelyJson(content);
      const normalized = normalizeMultiLogOutput(parsed, knownBrands, todayIso);
      sendJson(res, 200, normalized);
      return;
    }

    if (action === 'smart_parse') {
      const text = typeof body.text === 'string' ? body.text.trim().slice(0, 6000) : '';
      if (!text) {
        sendJson(res, 400, { error: 'text is required for smart_parse.' });
        return;
      }

      const knownBrands = sanitizeStringList(body.knownBrands);
      const knownShows = sanitizeKnownShows(body.knownShows);
      const todayIso = sanitizeTodayIso(body.todayIso);

      const content = await callSubqChatCompletion(apiKey, [
        {
          role: 'system',
          content: buildLogExtractionSystemPrompt(knownBrands, knownShows, todayIso),
        },
        {
          role: 'user',
          content: `Parse this Hindi, Hinglish, or English production note/transcript into date-grouped structured JSON ({ "entries": [...] }). Never merge different dates into one entry:\n\n${text}`,
        },
      ]);

      const parsed = parseDefensivelyJson(content);
      const normalized = normalizeMultiLogOutput(parsed, knownBrands, todayIso);
      sendJson(res, 200, normalized);
      return;
    }

    if (action === 'insights_coach') {
      const stats = body.stats;
      if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
        sendJson(res, 400, { error: 'Compact aggregated stats object is required.' });
        return;
      }

      const content = await callSubqChatCompletion(apiKey, [
        {
          role: 'system',
          content: [
            'You are FrameLog Studio Coach for an AI video episode producer.',
            'Be crisp, tactical, and grounded strictly in the provided stats.',
            'Do NOT use emojis, markdown formatting, or filler praise.',
            'Return ONLY raw JSON with exact schema:',
            '{ "headline": "6-10 word studio brief headline", "insights": [{ "tag": "PACE|REWORK|MILESTONE|EARNINGS", "title": "Short 4-7 word insight title", "action": "One concrete next step in <= 18 words." }] }',
            'Provide at most 3 insight cards.',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `Aggregated producer stats JSON:\n${JSON.stringify(stats)}`,
        },
      ]);

      const parsed = parseDefensivelyJson(content);
      const normalized = normalizeInsightsCoachOutput(parsed);
      sendJson(res, 200, normalized);
      return;
    }

    if (action === 'assistant_chat') {
      const contextSnapshot = body.contextSnapshot;
      if (!contextSnapshot || typeof contextSnapshot !== 'object' || Array.isArray(contextSnapshot)) {
        sendJson(res, 400, { error: 'contextSnapshot object is required for assistant_chat.' });
        return;
      }

      if (!Array.isArray(body.messages) || body.messages.length === 0) {
        sendJson(res, 400, { error: 'messages array is required for assistant_chat.' });
        return;
      }

      const recentTurns = body.messages.slice(-10);
      const formattedMessages: Array<{ role: 'user' | 'assistant'; content: unknown }> = [];

      for (const entry of recentTurns) {
        if (!entry || typeof entry !== 'object') continue;
        const msg = entry as { role?: unknown; text?: unknown; imageDataUri?: unknown };
        const role = msg.role === 'user' || msg.role === 'assistant' ? msg.role : null;
        if (!role) continue;

        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 4000) : '';
        const imageDataUri =
          role === 'user' && typeof msg.imageDataUri === 'string'
            ? msg.imageDataUri.trim()
            : '';

        if (imageDataUri) {
          if (!BASE64_IMAGE_URI_REGEX.test(imageDataUri)) {
            sendJson(res, 400, {
              error: 'Only base64 image data URIs are supported for attached images.',
            });
            return;
          }
          formattedMessages.push({
            role: 'user',
            content: [
              {
                type: 'text',
                text: text || 'Analyze this image and help me with it.',
              },
              {
                type: 'image_url',
                image_url: { url: imageDataUri },
              },
            ],
          });
        } else if (text) {
          formattedMessages.push({
            role,
            content: text,
          });
        }
      }

      if (formattedMessages.length === 0) {
        sendJson(res, 400, { error: 'At least one non-empty message is required.' });
        return;
      }

      const snapshotObj = contextSnapshot as {
        todayIso?: unknown;
        profile?: { customBrands?: unknown; todayIstIso?: unknown };
      };
      const assistantTodayIso = sanitizeTodayIso(
        body.todayIso ?? snapshotObj.profile?.todayIstIso ?? snapshotObj.todayIso
      );
      const assistantKnownBrands = sanitizeStringList(
        body.knownBrands ?? snapshotObj.profile?.customBrands
      );

      const systemPrompt = [
        'You are the FrameLog Studio Assistant helping an AI video episode producer directly inside FrameLog.',
        `Reference today date (IST): ${assistantTodayIso}.`,
        'STRICT GROUNDING RULES:',
        '- Ground every number, episode count, duration (MM:SS), date, streak, badge progress, efficiency %, and earnings figure strictly in the provided contextSnapshot JSON.',
        '- Never invent fake episodes, dates, shows, or earnings. If logs or a Wallet rate are missing, state that clearly and tell the user exactly where in FrameLog to add them (e.g., Log tab or Profile -> Wallet & Earnings).',
        '- Match the user language and style naturally across English and Hinglish.',
        '- Keep replies concise, structured (short totals, crisp **bold** labels, clean bullet points, and ready-to-copy WhatsApp drafts when asked).',
        '- Do NOT use emojis.',
        '',
        'MULTI-DATE LOG EXTRACTION & QUICK PASTE RULES (WHEN USER UPLOADS AN IMAGE OR ASKS TO LOG/FORMAT EPISODES):',
        '- If the user uploads an image (such as a handwritten monthly notebook page with a month header like "[Dec 1 to 31]" and left-margin day numbers 1..31, or a screenshot) or pastes text asking to log/update/format episodes across one or more dates:',
        '  1. Map each numbered row to its exact calendar date (YYYY-MM-DD, using the current year if omitted). Skip blank rows or off-days ("Sunday", "Holiday", "Off"). Never merge episodes from different dates into one entry. If two different Shows/Brands appear on the same date, output separate blocks for that same date.',
        '  2. In your visible reply, output a clean date-separated Quick Paste format repeating this exact block for each distinct day/show:',
        '     Date: YYYY-MM-DD',
        '     Brand: <Brand or blank>',
        '     Show: <Show>',
        '     Ep 1 - 03:08',
        '     Creations: 1 | Corrections: 0 | Extra Corrections: 0',
        '     Notes: <optional>',
        '  3. At the very end of your response, append the structured JSON inside these EXACT delimiters (do NOT explain the delimiters):',
        `     ${ENTRIES_JSON_START_MARKER}`,
        '     {"entries":[{"date":"YYYY-MM-DD","brand":"","show":"","episodes":[{"episodeNo":"Ep 1","minutes":3,"seconds":8}],"creations":1,"corrections":0,"extraCorrections":0,"description":""}]}',
        `     ${ENTRIES_JSON_END_MARKER}`,
        '- Only include the delimiter JSON block when you extracted one or more loggable episode entries from the user message or attached image.',
        '',
        `LIVE USER CONTEXT SNAPSHOT:\n${JSON.stringify(contextSnapshot)}`,
      ].join('\n');

      const rawReply = await callSubqChatCompletion(
        apiKey,
        [{ role: 'system', content: systemPrompt }, ...formattedMessages],
        ASSISTANT_TIMEOUT_MS
      );

      const { reply: cleanedReply, parsedEntries } = extractAssistantReplyAndEntries(
        rawReply,
        assistantKnownBrands,
        assistantTodayIso
      );
      if (!cleanedReply) {
        throw new Error('AI Assistant returned an empty reply.');
      }

      sendJson(res, 200, {
        reply: cleanedReply,
        ...(parsedEntries && parsedEntries.length > 0 ? { parsedEntries } : {}),
      });
      return;
    }

    // action === 'polish_whatsapp'
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim().slice(0, 6000) : '';
    if (!rawText) {
      sendJson(res, 400, { error: 'rawText is required for polish_whatsapp.' });
      return;
    }

    const rawTone = typeof body.tone === 'string' ? body.tone.trim() : 'studio';
    const tone: WhatsAppTone =
      rawTone === 'crisp' || rawTone === 'billing' ? rawTone : 'studio';

    const toneDirective =
      tone === 'studio'
        ? 'Studio Crisp: concise, high-signal producer EOD update for an internal studio WhatsApp thread.'
        : tone === 'crisp'
        ? 'Client Formal: polite, structured, client-ready delivery summary suitable for brand stakeholders.'
        : 'Extra-Correction Note: clear delivery breakdown highlighting regular vs extra corrections and total billed duration cleanly.';

    const content = await callSubqChatCompletion(apiKey, [
      {
        role: 'system',
        content: [
          'You polish daily WhatsApp EOD production updates for AI video episode creators.',
          `Target tone: ${toneDirective}`,
          'STRICT DATA INTEGRITY RULES:',
          '- Preserve EVERY episode number, EVERY MM:SS duration, total episodes, total duration, brand/show names, and EVERY correction / extra correction count or detail verbatim.',
          '- Do NOT invent numbers, durations, or episodes.',
          '- Keep WhatsApp formatting clean (*bold* headers, bullet points, no emojis).',
          'Return ONLY raw JSON: { "text": "polished whatsapp message" }.',
        ].join('\n'),
      },
      {
        role: 'user',
        content: rawText,
      },
    ]);

    let polishedText = '';
    try {
      const parsed = parseDefensivelyJson(content);
      if (parsed && typeof parsed === 'object' && typeof (parsed as { text?: unknown }).text === 'string') {
        polishedText = (parsed as { text: string }).text.trim();
      }
    } catch {
      polishedText = stripMarkdownFences(content);
    }

    if (!polishedText) {
      throw new Error('AI polish returned empty message text.');
    }

    sendJson(res, 200, { text: polishedText });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Assist request failed.';
    const status = message.toLowerCase().includes('abort') ? 504 : 502;
    sendJson(res, status, { error: message });
  }
}
