import type { AssistantContextSnapshot } from './assistantContext';
import { clampMinutes, clampSeconds } from './metrics';
import {
  parseMultiDateQuickText,
  type ParsedEpisodeInput,
  type ParsedWorkLogResult,
} from './quickTextParser';

export const AI_ASSIST_STORAGE_KEY = 'framelog_ai_enabled';
export const AI_ASSIST_CHANGE_EVENT = 'framelog:ai-assist-change';
export const INSIGHTS_COACH_CACHE_KEY = 'framelog_insights_coach_cache';
export const INSIGHTS_COACH_TTL_MS = 24 * 60 * 60 * 1000;
const SUBQ_TIMEOUT_MS = 20_000;
const SUBQ_ASSISTANT_TIMEOUT_MS = 35_000;

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageDataUri?: string;
  parsedEntries?: ParsedWorkLogResult[];
  createdAt: number;
  isError?: boolean;
}

export interface AssistantChatApiMessage {
  role: 'user' | 'assistant';
  text: string;
  imageDataUri?: string;
}

export type WhatsAppPolishTone = 'studio' | 'crisp' | 'billing';

export interface SubqStructuredEpisode {
  episodeNo: string;
  minutes: number;
  seconds: number;
}

export interface SubqStructuredLogResponse {
  date?: string;
  brand?: string;
  show?: string;
  episodes: SubqStructuredEpisode[];
  creations?: number | string;
  corrections?: number | string;
  extraCorrections?: number | string;
  description?: string;
}

export interface SubqMultiLogResponse {
  entries?: SubqStructuredLogResponse[];
  date?: string;
  brand?: string;
  show?: string;
  episodes?: SubqStructuredEpisode[];
  creations?: number | string;
  corrections?: number | string;
  extraCorrections?: number | string;
  description?: string;
}

export interface AssistantChatResponse {
  reply: string;
  parsedEntries?: ParsedWorkLogResult[];
}

export interface CoachInsightCard {
  tag: string;
  title: string;
  action: string;
}

export interface InsightsCoachResponse {
  headline: string;
  insights: CoachInsightCard[];
}

export interface InsightsCoachCacheEntry extends InsightsCoachResponse {
  cachedAt: number;
  userKey: string;
}

export interface InsightsCoachStatsPayload {
  totalMinsThisWeek: number;
  totalMinsThisMonth: number;
  firstPassEfficiencyPct: number;
  topReworkBrands: Array<{ brand: string; reworkPct: number; reworkCount: number }>;
  dailyAvgMins: number;
  monthlyEarnings: string | null;
  nextMilestone: string;
}

export class SubqActionError extends Error {
  status?: number;
  isAuthMissing?: boolean;

  constructor(message: string, status?: number, isAuthMissing = false) {
    super(message);
    this.name = 'SubqActionError';
    this.status = status;
    this.isAuthMissing = isAuthMissing;
  }
}

export function readAiAssistEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AI_ASSIST_STORAGE_KEY);
    if (raw === 'false' || raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function writeAiAssistEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AI_ASSIST_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or private mode errors
  }
  try {
    window.dispatchEvent(
      new CustomEvent<boolean>(AI_ASSIST_CHANGE_EVENT, { detail: enabled })
    );
  } catch {
    // Ignore environments without CustomEvent dispatch
  }
}

function normalizeCountOrTextField(value: number | string | undefined): string | undefined {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return undefined;
    return String(Math.floor(value));
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || /^0+$/.test(trimmed) || /^null$/i.test(trimmed) || /^none$/i.test(trimmed)) {
      return undefined;
    }
    return trimmed;
  }
  return undefined;
}

export function normalizeSubqLogToParsedResult(
  payload: SubqStructuredLogResponse | null | undefined
): ParsedWorkLogResult {
  if (!payload || typeof payload !== 'object') {
    return { dateExplicit: false, episodes: [], hasAnyMatch: false };
  }
  const dateRaw = typeof payload.date === 'string' ? payload.date.trim() : '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : undefined;
  const dateExplicit = Boolean(date);

  const brand =
    typeof payload.brand === 'string' && payload.brand.trim()
      ? payload.brand.trim()
      : undefined;
  const show =
    typeof payload.show === 'string' && payload.show.trim()
      ? payload.show.trim()
      : undefined;

  const episodes: ParsedEpisodeInput[] = Array.isArray(payload.episodes)
    ? payload.episodes
        .map((ep) => {
          const epNo = typeof ep?.episodeNo === 'string' ? ep.episodeNo.trim() : '';
          const mRaw = Number(ep?.minutes ?? 0);
          const sRaw = Number(ep?.seconds ?? 0);
          const totalSec = Math.max(
            0,
            Math.min(
              999 * 60 + 59,
              (Number.isFinite(mRaw) && mRaw > 0 ? Math.floor(mRaw) : 0) * 60 +
                (Number.isFinite(sRaw) && sRaw > 0 ? Math.floor(sRaw) : 0)
            )
          );
          return {
            episodeNo: epNo,
            durationMin: clampMinutes(Math.floor(totalSec / 60)),
            durationSec: clampSeconds(totalSec % 60),
          };
        })
        .filter((ep) => ep.episodeNo || ep.durationMin > 0 || ep.durationSec > 0)
    : [];

  const creations = normalizeCountOrTextField(payload.creations);
  const corrections = normalizeCountOrTextField(payload.corrections);
  const extraCorrections = normalizeCountOrTextField(payload.extraCorrections);
  const description =
    typeof payload.description === 'string' && payload.description.trim()
      ? payload.description.trim()
      : undefined;

  const hasAnyMatch = Boolean(
    episodes.length > 0 ||
      brand ||
      show ||
      creations ||
      corrections ||
      extraCorrections ||
      description ||
      dateExplicit
  );

  return {
    date,
    dateExplicit,
    brand,
    show,
    episodes,
    creations,
    corrections,
    extraCorrections,
    description,
    hasAnyMatch,
  };
}

export function normalizeSubqMultiLogToParsedResults(
  payload: SubqMultiLogResponse | SubqStructuredLogResponse[] | null | undefined,
  fallbackTodayIso?: string
): ParsedWorkLogResult[] {
  if (!payload) return [];

  const rawEntries: SubqStructuredLogResponse[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.entries)
    ? payload.entries
    : [payload as SubqStructuredLogResponse];

  const results: ParsedWorkLogResult[] = [];
  for (const item of rawEntries) {
    const normalized = normalizeSubqLogToParsedResult(item);
    const hasLoggableData = Boolean(
      normalized.episodes.length > 0 ||
        normalized.show ||
        normalized.brand ||
        normalized.creations ||
        normalized.corrections ||
        normalized.extraCorrections ||
        normalized.description
    );
    if (!normalized.hasAnyMatch || !hasLoggableData) continue;

    if (!normalized.date && fallbackTodayIso && /^\d{4}-\d{2}-\d{2}$/.test(fallbackTodayIso)) {
      results.push({ ...normalized, date: fallbackTodayIso });
    } else {
      results.push(normalized);
    }
  }

  return results;
}

export function readCachedInsightsCoach(
  userKey: string,
  now: number = Date.now()
): InsightsCoachCacheEntry | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(INSIGHTS_COACH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InsightsCoachCacheEntry>;
    if (
      !parsed ||
      parsed.userKey !== userKey ||
      typeof parsed.cachedAt !== 'number' ||
      !Number.isFinite(parsed.cachedAt) ||
      now - parsed.cachedAt > INSIGHTS_COACH_TTL_MS ||
      typeof parsed.headline !== 'string' ||
      !Array.isArray(parsed.insights) ||
      parsed.insights.length === 0
    ) {
      return null;
    }
    return {
      userKey: parsed.userKey,
      cachedAt: parsed.cachedAt,
      headline: parsed.headline,
      insights: parsed.insights.slice(0, 3),
    };
  } catch {
    return null;
  }
}

export function writeCachedInsightsCoach(
  userKey: string,
  data: InsightsCoachResponse,
  now: number = Date.now()
): InsightsCoachCacheEntry {
  const entry: InsightsCoachCacheEntry = {
    userKey,
    cachedAt: now,
    headline: data.headline,
    insights: data.insights.slice(0, 3),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(INSIGHTS_COACH_CACHE_KEY, JSON.stringify(entry));
    } catch {
      // Ignore storage quota errors
    }
  }
  return entry;
}

export function formatCacheAgeLabel(cachedAt: number, now: number = Date.now()): string {
  const diffMs = Math.max(0, now - cachedAt);
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours < 1) {
    return 'Updated just now';
  }
  return `Updated ${hours}h ago`;
}

/**
 * Resizes and compresses a user-selected image on an off-screen canvas (max 1024px wide JPEG, quality 0.78)
 * and immediately revokes the temporary object URL.
 */
export function compressImageForSubq(
  file: File,
  maxWidth = 1024,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      reject(new Error('Image processing is unavailable in this environment.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    let settled = false;

    const cleanup = () => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Ignore cleanup errors
      }
    };

    img.onload = () => {
      if (settled) return;
      settled = true;
      try {
        const srcW = Math.max(1, img.naturalWidth || img.width || 1);
        const srcH = Math.max(1, img.naturalHeight || img.height || 1);
        const scale = srcW > maxWidth ? maxWidth / srcW : 1;
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not initialize image canvas.');
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUri = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUri);
      } catch (err) {
        reject(
          err instanceof Error ? err : new Error('Failed to compress screenshot.')
        );
      } finally {
        cleanup();
      }
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Could not read the selected image file.'));
    };

    img.src = objectUrl;
  });
}

async function getFirebaseIdToken(): Promise<string | null> {
  try {
    const { auth } = await import('../lib/firebase');
    const token = await auth.currentUser?.getIdToken();
    return token || null;
  } catch {
    return null;
  }
}

async function postSubqAi<T>(
  payload: Record<string, unknown>,
  timeoutMs: number = SUBQ_TIMEOUT_MS
): Promise<T> {
  const token = await getFirebaseIdToken();
  if (!token) {
    throw new SubqActionError('Sign in to use AI Assist.', 401, true);
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch('/api/subq-ai', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | (T & { error?: string })
      | null;

    if (!response.ok) {
      const msg =
        data && typeof data.error === 'string' && data.error.trim()
          ? data.error.trim()
          : `AI request failed (${response.status}).`;
      throw new SubqActionError(msg, response.status);
    }

    if (!data) {
      throw new SubqActionError('Empty AI response from server.', response.status);
    }

    return data;
  } catch (err) {
    if (err instanceof SubqActionError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new SubqActionError('AI request timed out after 20s.', 504);
    }
    throw new SubqActionError(
      err instanceof Error ? err.message : 'Network error calling AI Assist.'
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function screenshotToLog(params: {
  imageDataUri: string;
  knownBrands: string[];
  knownShows: Array<{ brand: string; show: string }>;
  todayIso: string;
}): Promise<ParsedWorkLogResult[]> {
  const raw = await postSubqAi<SubqMultiLogResponse>(
    {
      action: 'screenshot_to_log',
      imageDataUri: params.imageDataUri,
      knownBrands: params.knownBrands,
      knownShows: params.knownShows,
      todayIso: params.todayIso,
    },
    SUBQ_ASSISTANT_TIMEOUT_MS
  );
  return normalizeSubqMultiLogToParsedResults(raw, params.todayIso);
}

export async function smartParseWithAi(params: {
  text: string;
  knownBrands: string[];
  knownShows: Array<{ brand: string; show: string }>;
  todayIso: string;
}): Promise<ParsedWorkLogResult[]> {
  const raw = await postSubqAi<SubqMultiLogResponse>({
    action: 'smart_parse',
    text: params.text,
    knownBrands: params.knownBrands,
    knownShows: params.knownShows,
    todayIso: params.todayIso,
  });
  return normalizeSubqMultiLogToParsedResults(raw, params.todayIso);
}

export async function generateInsightsCoach(
  stats: InsightsCoachStatsPayload
): Promise<InsightsCoachResponse> {
  return postSubqAi<InsightsCoachResponse>({
    action: 'insights_coach',
    stats,
  });
}

export async function polishWhatsAppWithAi(params: {
  rawText: string;
  tone: WhatsAppPolishTone;
}): Promise<string> {
  const res = await postSubqAi<{ text: string }>({
    action: 'polish_whatsapp',
    rawText: params.rawText,
    tone: params.tone,
  });
  if (!res || typeof res.text !== 'string' || !res.text.trim()) {
    throw new SubqActionError('AI Polish returned empty text.');
  }
  return res.text.trim();
}

/**
 * Prepares the last `maxTurns` chat turns for `/api/subq-ai`, stripping heavy base64
 * `imageDataUri` payloads from earlier turns while keeping any image on the active final user turn.
 */
export function prepareAssistantMessagesForPayload(
  messages: AssistantChatMessage[] | null | undefined,
  maxTurns = 10
): AssistantChatApiMessage[] {
  if (!Array.isArray(messages)) return [];
  const valid = messages.filter(
    (m) =>
      Boolean(m) &&
      !m.isError &&
      ((typeof m.text === 'string' && m.text.trim().length > 0) || Boolean(m.imageDataUri))
  );
  const recent = valid.slice(-maxTurns);

  return recent.map((m, idx) => {
    const isLatestUserTurn = idx === recent.length - 1 && m.role === 'user';
    const base: AssistantChatApiMessage = {
      role: m.role,
      text: (typeof m.text === 'string' ? m.text : '').trim(),
    };
    if (isLatestUserTurn && m.imageDataUri) {
      base.imageDataUri = m.imageDataUri;
    }
    return base;
  });
}

export async function sendAssistantChat(params: {
  contextSnapshot: AssistantContextSnapshot;
  messages: AssistantChatMessage[];
  knownBrands?: string[];
  todayIso?: string;
}): Promise<AssistantChatResponse> {
  const payloadMessages = prepareAssistantMessagesForPayload(params.messages, 10);
  const res = await postSubqAi<{
    reply: string;
    parsedEntries?: SubqStructuredLogResponse[];
  }>(
    {
      action: 'assistant_chat',
      contextSnapshot: params.contextSnapshot,
      messages: payloadMessages,
      ...(params.knownBrands ? { knownBrands: params.knownBrands } : {}),
      ...(params.todayIso ? { todayIso: params.todayIso } : {}),
    },
    SUBQ_ASSISTANT_TIMEOUT_MS
  );
  if (!res || typeof res.reply !== 'string' || !res.reply.trim()) {
    throw new SubqActionError('AI Assistant returned an empty response.');
  }

  const reply = res.reply.trim();
  const fallbackToday =
    params.todayIso || params.contextSnapshot?.profile?.todayIstIso || '';
  let parsedEntries = normalizeSubqMultiLogToParsedResults(
    res.parsedEntries,
    fallbackToday
  );

  // Defensive client fallback: if the assistant formatted explicit `Date: YYYY-MM-DD`
  // Quick Paste blocks in its reply without appending the hidden JSON marker, extract them cleanly.
  if (
    parsedEntries.length === 0 &&
    /(?:^|\n)\s*date\s*:\s*20\d{2}-\d{2}-\d{2}/i.test(reply)
  ) {
    const fallbackBrands = params.knownBrands ?? [];
    const fallbackExtracted = parseMultiDateQuickText(
      reply,
      fallbackBrands,
      [],
      fallbackToday || new Date().toISOString().slice(0, 10)
    ).filter((e) => e.episodes.length > 0 || Boolean(e.show));
    if (fallbackExtracted.length > 0) {
      parsedEntries = fallbackExtracted;
    }
  }

  return {
    reply,
    ...(parsedEntries.length > 0 ? { parsedEntries } : {}),
  };
}
