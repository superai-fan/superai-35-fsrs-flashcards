import type { CardDraft, CardType } from '../types/flashcard';
import { hasClozeSyntax } from './cloze';

export type GenerationMode = 'auto' | 'qa' | 'cloze';

function makeDraftId(index: number): string {
  return `draft-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

function cleanLine(raw: string): string {
  return raw
    .replace(/^[\s\-*•·\d.、()（）]+/, '')
    .trim();
}

function makeClozeFromSentence(sentence: string): { front: string; back: string } | null {
  const trimmed = sentence.trim();
  if (trimmed.length < 8) {
    return null;
  }

  if (hasClozeSyntax(trimmed)) {
    return { front: trimmed, back: trimmed.replace(/\{\{c\d+::([^}:]+)(?:::[^}]+)?\}\}/g, '$1') };
  }

  // 1. Bold markdown **keyword**
  const boldMatches = Array.from(trimmed.matchAll(/\*\*([^*]{2,36})\*\*/g));
  if (boldMatches.length > 0) {
    let idx = 1;
    const front = trimmed.replace(/\*\*([^*]{2,36})\*\*/g, (_, inner: string) => {
      const token = `{{c${idx}::${inner.trim()}}}`;
      idx += 1;
      return token;
    });
    const back = boldMatches.map((m) => m[1].trim()).join('、');
    return { front, back };
  }

  // 2. Quoted Chinese concepts 「...」 / “...” / 《...》
  const quoteMatch = trimmed.match(/[「“《]([^」”》]{2,28})[」”》]/);
  if (quoteMatch && quoteMatch[1]) {
    const keyword = quoteMatch[1].trim();
    const front = trimmed.replace(quoteMatch[0], `{{c1::${keyword}}}`);
    return { front, back: keyword };
  }

  // 3. Term + colon + explanation -> mask either definition core or term
  const colonMatch = trimmed.match(/^([^：:]{2,26})[：:]\s*(.{4,})$/);
  if (colonMatch) {
    const term = colonMatch[1].trim();
    const desc = colonMatch[2].trim();
    const front = `{{c1::${term}}}：${desc}`;
    return { front, back: term };
  }

  // 4. "是 / 指 / 称为 / 包括" definition pattern
  const defMatch = trimmed.match(
    /^(.{2,24}?)(是指|称为|定义为|的核心是|本质是|包括|由)(.{4,})$/,
  );
  if (defMatch) {
    const subject = defMatch[1].trim();
    const verb = defMatch[2];
    const rest = defMatch[3].trim();
    const core = rest.replace(/[。；;！!？?]+$/, '');
    if (core.length <= 36) {
      return {
        front: `${subject}${verb}{{c1::${core}}}。`,
        back: core,
      };
    }
    return {
      front: `{{c1::${subject}}}${verb}${rest}`,
      back: subject,
    };
  }

  // 5. Acronym / year / numeric value fallback
  const entityMatch = trimmed.match(/([A-Z]{2,}[A-Za-z0-9-]*|\d{3,4}年|\d+(?:\.\d+)?%)/);
  if (entityMatch && entityMatch[1]) {
    const target = entityMatch[1];
    return {
      front: trimmed.replace(target, `{{c1::${target}}}`),
      back: target,
    };
  }

  return null;
}

export function parseNotesToFlashcards(
  rawText: string,
  mode: GenerationMode = 'auto',
  maxCards = 30,
): CardDraft[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const drafts: CardDraft[] = [];
  const seen = new Set<string>();

  const pushDraft = (type: CardType, front: string, back: string, tags: string[] = []) => {
    const f = front.trim();
    const b = back.trim();
    if (!f || !b || drafts.length >= maxCards) {
      return;
    }
    const dedupKey = `${type}:${f.toLowerCase()}`;
    if (seen.has(dedupKey)) {
      return;
    }
    seen.add(dedupKey);
    drafts.push({
      id: makeDraftId(drafts.length),
      type,
      front: f,
      back: b,
      tags,
      selected: true,
    });
  };

  // Pass 1: Explicit Q&A pairs (问：... 答：... or Q: ... A: ...)
  const lines = normalized.split('\n');
  let currentHeading = '';
  let pendingQuestion: string | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) {
      continue;
    }

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      currentHeading = headingMatch[1].trim();
      // Look ahead for body lines under this heading
      const bodyLines: string[] = [];
      let j = i + 1;
      while (j < lines.length) {
        const nextLine = lines[j].trim();
        if (!nextLine) {
          if (bodyLines.length > 0) break;
          j += 1;
          continue;
        }
        if (/^#{1,4}\s+/.test(nextLine)) break;
        if (/^(?:[-*•]\s+|\d+[.、]\s+)/.test(nextLine)) break;
        bodyLines.push(nextLine);
        j += 1;
      }
      if (bodyLines.length > 0 && mode !== 'cloze') {
        const bodyText = bodyLines.join(' ');
        if (bodyText.length >= 8) {
          pushDraft(
            'qa',
            `请简述「${currentHeading}」的核心要点？`,
            bodyText,
            [currentHeading.slice(0, 12)],
          );
          i = j - 1;
          continue;
        }
      }
      continue;
    }

    const qMatch = line.match(/^(?:问|Q|Question)[：:]\s*(.+)$/i);
    if (qMatch) {
      pendingQuestion = qMatch[1].trim();
      continue;
    }

    const aMatch = line.match(/^(?:答|A|Answer)[：:]\s*(.+)$/i);
    if (aMatch && pendingQuestion) {
      const answer = aMatch[1].trim();
      if (mode === 'cloze') {
        pushDraft(
          'cloze',
          `${pendingQuestion} — {{c1::${answer}}}`,
          answer,
          currentHeading ? [currentHeading.slice(0, 12)] : ['笔记提炼'],
        );
      } else {
        pushDraft(
          'qa',
          pendingQuestion,
          answer,
          currentHeading ? [currentHeading.slice(0, 12)] : ['笔记提炼'],
        );
      }
      pendingQuestion = null;
      continue;
    }

    // Already contains explicit cloze syntax
    if (hasClozeSyntax(line)) {
      const plainAnswer = line
        .replace(/\{\{c\d+::([^}:]+)(?:::[^}]+)?\}\}/g, '$1')
        .trim();
      pushDraft(
        'cloze',
        cleanLine(line),
        plainAnswer,
        currentHeading ? [currentHeading.slice(0, 12)] : ['挖空卡'],
      );
      continue;
    }

    const cleaned = cleanLine(line);
    if (cleaned.length < 6) {
      continue;
    }

    // Key: Value or Key - Value definition line
    const kvMatch = cleaned.match(/^([^：:—–-]{2,28})(?:[：:]|\s+[—–-]\s+)(.{4,})$/);
    if (kvMatch) {
      const term = kvMatch[1].trim();
      const definition = kvMatch[2].trim();
      const tagList = currentHeading ? [currentHeading.slice(0, 12)] : ['概念速记'];

      if (mode === 'cloze') {
        pushDraft('cloze', `{{c1::${term}}}：${definition}`, term, tagList);
      } else if (mode === 'qa') {
        pushDraft('qa', `什么是「${term}」？`, definition, tagList);
      } else {
        // Auto mode: alternate cleanly between Q&A and Cloze
        if (drafts.length % 2 === 0) {
          pushDraft('qa', `「${term}」的含义与核心要点是什么？`, definition, tagList);
        } else {
          pushDraft('cloze', `{{c1::${term}}}：${definition}`, term, tagList);
        }
      }
      continue;
    }

    // General prose sentence splitting
    const sentences = cleaned
      .split(/(?<=[。！？!?；;])/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 10);

    for (const sentence of sentences) {
      if (drafts.length >= maxCards) break;
      const clozeCandidate = makeClozeFromSentence(sentence);
      const tagList = currentHeading ? [currentHeading.slice(0, 12)] : ['正文拆解'];

      if (clozeCandidate && (mode === 'cloze' || mode === 'auto')) {
        pushDraft('cloze', clozeCandidate.front, clozeCandidate.back, tagList);
      } else {
        const subjectMatch = sentence.match(/^([^，,。；;]{2,18})/);
        const topic = subjectMatch ? subjectMatch[1] : '以下知识点';
        pushDraft(
          'qa',
          `关于「${topic}」，请回忆其关键内容：`,
          sentence,
          tagList,
        );
      }
    }
  }

  return drafts;
}
