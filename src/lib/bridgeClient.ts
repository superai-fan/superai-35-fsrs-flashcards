import type { CardDraft } from '../types/flashcard';
import type { GenerationMode } from './noteParser';

export interface LocalServiceHealth {
  ok: boolean;
  engine?: string;
  presetsCount?: number;
  jobsCount?: number;
}

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export async function checkLocalServiceHealth(
  baseUrl: string,
): Promise<LocalServiceHealth> {
  const clean = normalizeBaseUrl(baseUrl);
  if (!clean) {
    return { ok: false };
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${clean}/api/health`, {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { ok: false };
    }
    const data = (await res.json()) as {
      status?: string;
      engine?: string;
      presets_count?: number;
      jobs_count?: number;
    };
    return {
      ok: data.status === 'ok',
      engine: data.engine,
      presetsCount: data.presets_count,
      jobsCount: data.jobs_count,
    };
  } catch {
    return { ok: false };
  }
}

export async function requestRemoteCardGeneration(
  baseUrl: string,
  notes: string,
  mode: GenerationMode,
  maxCards = 30,
): Promise<CardDraft[] | null> {
  const clean = normalizeBaseUrl(baseUrl);
  if (!clean) {
    return null;
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${clean}/api/cards/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source_notes: notes,
        mode,
        max_cards: maxCards,
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as {
      cards?: Array<{
        type: 'qa' | 'cloze';
        front: string;
        back: string;
        tags?: string[];
      }>;
    };
    if (!Array.isArray(data.cards)) {
      return null;
    }
    return data.cards.map((item, idx) => ({
      id: `svc-draft-${Date.now()}-${idx}`,
      type: item.type === 'cloze' ? 'cloze' : 'qa',
      front: item.front,
      back: item.back,
      tags: Array.isArray(item.tags) ? item.tags : [],
      selected: true,
    }));
  } catch {
    return null;
  }
}
