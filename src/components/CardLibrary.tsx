import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CardType, Deck, Flashcard } from '../types/flashcard';
import {
  exportBackupJson,
  exportCardsToAnkiTsv,
  exportCardsToCsv,
  triggerFileDownload,
} from '../lib/exporter';
import { renderClozePlainBack } from '../lib/cloze';

interface CardLibraryProps {
  decks: Deck[];
  cards: Flashcard[];
  activeDeckId: string | null;
  onAddCard: () => void;
  onEditCard: (card: Flashcard) => void;
  onDeleteCard: (cardId: string) => void;
  onImportBackupJson: (rawJson: string) => { ok: boolean; message: string };
}

export const CardLibrary: React.FC<CardLibraryProps> = ({
  decks,
  cards,
  activeDeckId,
  onAddCard,
  onEditCard,
  onDeleteCard,
  onImportBackupJson,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CardType>('all');
  const [deckFilter, setDeckFilter] = useState<string>(activeDeckId || 'all');
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const deckNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of decks) map.set(d.id, d.name);
    return map;
  }, [decks]);

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((card) => {
      if (deckFilter !== 'all' && card.deckId !== deckFilter) return false;
      if (typeFilter !== 'all' && card.type !== typeFilter) return false;
      if (!q) return true;
      return (
        card.front.toLowerCase().includes(q) ||
        card.back.toLowerCase().includes(q) ||
        card.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [cards, deckFilter, typeFilter, query]);

  const handleExportTsv = () => {
    if (filteredCards.length === 0) {
      setNotice('当前筛选结果为空，暂无可导出的卡片。');
      return;
    }
    const content = exportCardsToAnkiTsv(filteredCards);
    triggerFileDownload(
      content,
      `superai-anki-${new Date().toISOString().slice(0, 10)}.tsv`,
      'text/tab-separated-values;charset=utf-8',
    );
    setNotice(`已导出 ${filteredCards.length} 张卡片为 Anki 兼容制表符文件（.tsv）。`);
  };

  const handleExportCsv = () => {
    if (filteredCards.length === 0) {
      setNotice('当前筛选结果为空，暂无可导出的卡片。');
      return;
    }
    const content = exportCardsToCsv(filteredCards);
    triggerFileDownload(
      content,
      `superai-cards-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8',
    );
    setNotice(`已导出 ${filteredCards.length} 张卡片为表格文件（.csv）。`);
  };

  const handleExportJson = () => {
    const content = exportBackupJson(decks, cards);
    triggerFileDownload(
      content,
      `superai-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json;charset=utf-8',
    );
    setNotice(`已导出全部 ${decks.length} 个牌组与 ${cards.length} 张卡片的完整 JSON 备份。`);
  };

  const handleBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportBackupJson(text);
      setNotice(result.message);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold text-[#0F172A]">卡片库与导出</h1>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            检索编辑所有闪卡，一键导出 Anki 兼容制表符 .tsv / .csv 或完整 JSON 备份
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportTsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" />
            导出 Anki (.tsv)
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" />
            导出 .csv
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" />
            备份 .json
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
          >
            <Upload className="h-3.5 w-3.5" />
            导入备份
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleBackupFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={onAddCard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            新建卡片
          </button>
        </div>
      </header>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-[#E5E7EB] bg-[#F9FAFB] px-6 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索题面、答案或标签..."
            className="w-full rounded-lg border border-[#E5E7EB] bg-white py-1.5 pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:outline-none"
          />
        </div>

        <select
          value={deckFilter}
          aria-label="按牌组筛选"
          onChange={(e) => setDeckFilter(e.target.value)}
          className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
        >
          <option value="all">全部牌组</option>
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-white p-0.5 text-xs">
          {(
            [
              { id: 'all', label: '全部卡型' },
              { id: 'qa', label: '问答卡' },
              { id: 'cloze', label: '挖空卡' },
            ] as Array<{ id: 'all' | CardType; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTypeFilter(item.id)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                typeFilter === item.id
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="mx-6 mt-3 flex items-center justify-between rounded-lg border border-[#16A34A]/25 bg-[#16A34A]/5 px-3.5 py-2 text-xs text-[#16A34A]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[#16A34A]/70 hover:text-[#16A34A]"
          >
            关闭
          </button>
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {filteredCards.length === 0 ? (
          <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] text-sm text-[#94A3B8]">
            当前条件下没有匹配的闪卡
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#475569]">
                  <th className="px-4 py-2.5 font-medium">卡型与牌组</th>
                  <th className="px-4 py-2.5 font-medium">题面</th>
                  <th className="px-4 py-2.5 font-medium">答案 / 解析</th>
                  <th className="px-4 py-2.5 font-medium">记忆参数</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] bg-white">
                {filteredCards.map((card) => (
                  <tr
                    key={card.id}
                    className="transition-colors hover:bg-[#F9FAFB]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 align-top">
                      <span className="inline-block rounded bg-[#0F172A] px-1.5 py-0.5 text-[10px] font-medium text-white">
                        {card.type === 'cloze' ? '挖空' : '问答'}
                      </span>
                      <div className="mt-1 text-[11px] text-[#94A3B8]">
                        {deckNameMap.get(card.deckId) || '未分类'}
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top font-medium text-[#0F172A]">
                      <div className="line-clamp-2">
                        {card.type === 'cloze'
                          ? renderClozePlainBack(card.front)
                          : card.front}
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top text-[#475569]">
                      <div className="line-clamp-2">{card.back}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-top font-mono text-[11px] text-[#475569]">
                      <div>稳定度 {card.stability.toFixed(1)} 天</div>
                      <div className="text-[#94A3B8]">
                        难度 {card.difficulty > 0 ? card.difficulty.toFixed(1) : '-'} · 复习 {card.reps} 次
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onEditCard(card)}
                        className="mr-1 rounded p-1 text-[#475569] hover:bg-[#E5E7EB]/60 hover:text-[#0F172A]"
                        aria-label="编辑卡片"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        className="rounded p-1 text-[#94A3B8] hover:bg-[#E5E7EB]/60 hover:text-[#0F172A]"
                        aria-label="删除卡片"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
