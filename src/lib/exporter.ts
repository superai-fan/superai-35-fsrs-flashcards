import type { Deck, Flashcard } from '../types/flashcard';

function sanitizeTsvCell(text: string): string {
  return text.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
}

function escapeCsvCell(text: string): string {
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportCardsToAnkiTsv(cards: Flashcard[]): string {
  const header = '#separator:tab\n#html:true\n#tags column:3';
  const rows = cards.map((card) => {
    const front = sanitizeTsvCell(card.front);
    const back = sanitizeTsvCell(card.back);
    const tags = sanitizeTsvCell(card.tags.join(' '));
    return `${front}\t${back}\t${tags}`;
  });
  return `\uFEFF${header}\n${rows.join('\n')}`;
}

export function exportCardsToCsv(cards: Flashcard[]): string {
  const header = ['题面', '答案与解析', '卡片类型', '标签', '记忆稳定度(天)', '难度', '下次复习时间'].join(',');
  const rows = cards.map((card) =>
    [
      escapeCsvCell(card.front),
      escapeCsvCell(card.back),
      escapeCsvCell(card.type === 'cloze' ? '挖空卡' : '问答卡'),
      escapeCsvCell(card.tags.join(' ')),
      String(card.stability),
      String(card.difficulty),
      escapeCsvCell(card.due),
    ].join(','),
  );
  return `\uFEFF${header}\n${rows.join('\n')}`;
}

export interface DeckBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  decks: Deck[];
  cards: Flashcard[];
}

export function exportBackupJson(decks: Deck[], cards: Flashcard[]): string {
  const payload: DeckBackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    decks,
    cards,
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
