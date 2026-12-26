export interface ClozeSegment {
  kind: 'text' | 'cloze';
  content: string;
  index?: number;
  hint?: string;
}

const CLOZE_PATTERN = /\{\{c(\d+)::([^}:]+?)(?:::([^}]+?))?\}\}/g;

export function hasClozeSyntax(text: string): boolean {
  return /\{\{c\d+::[^}]+?\}\}/.test(text);
}

export function parseClozeSegments(text: string): ClozeSegment[] {
  const segments: ClozeSegment[] = [];
  let cursor = 0;

  for (const match of text.matchAll(CLOZE_PATTERN)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > cursor) {
      segments.push({
        kind: 'text',
        content: text.slice(cursor, matchIndex),
      });
    }
    segments.push({
      kind: 'cloze',
      index: Number(match[1]),
      content: match[2].trim(),
      hint: match[3]?.trim(),
    });
    cursor = matchIndex + match[0].length;
  }

  if (cursor < text.length) {
    segments.push({
      kind: 'text',
      content: text.slice(cursor),
    });
  }

  return segments;
}

export function extractClozeAnswers(text: string): string[] {
  return parseClozeSegments(text)
    .filter((seg) => seg.kind === 'cloze')
    .map((seg) => seg.content);
}

export function renderClozePlainFront(text: string): string {
  return parseClozeSegments(text)
    .map((seg) =>
      seg.kind === 'cloze' ? `[ ${seg.hint || '……'} ]` : seg.content,
    )
    .join('');
}

export function renderClozePlainBack(text: string): string {
  return parseClozeSegments(text)
    .map((seg) => (seg.kind === 'cloze' ? `【${seg.content}】` : seg.content))
    .join('');
}
