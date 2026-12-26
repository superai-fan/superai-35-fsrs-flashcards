import React, { useState } from 'react';
import {
  Check,
  FileText,
  FolderPlus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CardDraft, Deck } from '../types/flashcard';
import {
  type GenerationMode,
  parseNotesToFlashcards,
} from '../lib/noteParser';
import { SAMPLE_NOTE_TEMPLATE } from '../lib/sampleDecks';
import { requestRemoteCardGeneration } from '../lib/bridgeClient';

interface NoteGeneratorProps {
  decks: Deck[];
  activeDeckId: string | null;
  localServiceUrl: string;
  onImportDrafts: (
    drafts: CardDraft[],
    targetDeckId: string | null,
    newDeckName?: string,
  ) => void;
}

export const NoteGenerator: React.FC<NoteGeneratorProps> = ({
  decks,
  activeDeckId,
  localServiceUrl,
  onImportDrafts,
}) => {
  const [sourceNotes, setSourceNotes] = useState('');
  const [mode, setMode] = useState<GenerationMode>('auto');
  const [drafts, setDrafts] = useState<CardDraft[]>([]);
  const [targetDeckId, setTargetDeckId] = useState<string>(
    activeDeckId || decks[0]?.id || '__new__',
  );
  const [newDeckName, setNewDeckName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!sourceNotes.trim()) {
      setStatusMessage('请先粘贴或输入一段学习笔记、知识点或文章摘录。');
      return;
    }
    setIsGenerating(true);
    setStatusMessage(null);

    let generated: CardDraft[] | null = null;
    if (localServiceUrl.trim()) {
      generated = await requestRemoteCardGeneration(
        localServiceUrl,
        sourceNotes,
        mode,
        30,
      );
    }
    if (!generated || generated.length === 0) {
      generated = parseNotesToFlashcards(sourceNotes, mode, 30);
    }

    setDrafts(generated);
    setIsGenerating(false);

    if (generated.length === 0) {
      setStatusMessage('未识别出可拆解的知识点，可尝试按条目、问/答或加粗关键词分段粘贴。');
    } else {
      setStatusMessage(`已自动拆解出 ${generated.length} 张闪卡草稿，可逐条微调后一键入库。`);
    }
  };

  const toggleDraft = (id: string) => {
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, selected: !d.selected } : d)),
    );
  };

  const updateDraftField = (
    id: string,
    field: 'front' | 'back' | 'type',
    value: string,
  ) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              [field]: field === 'type' ? (value as 'qa' | 'cloze') : value,
            }
          : d,
      ),
    );
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const selectedDrafts = drafts.filter((d) => d.selected);

  const handleImport = () => {
    if (selectedDrafts.length === 0) {
      setStatusMessage('请至少勾选 1 张闪卡草稿再导入。');
      return;
    }
    const useNewDeck = targetDeckId === '__new__' || decks.length === 0;
    const deckTitle = useNewDeck
      ? newDeckName.trim() || `笔记牌组 ${new Date().toLocaleDateString('zh-CN')}`
      : undefined;

    onImportDrafts(
      selectedDrafts,
      useNewDeck ? null : targetDeckId,
      deckTitle,
    );
    setDrafts([]);
    setSourceNotes('');
    setNewDeckName('');
    setStatusMessage(`已成功将 ${selectedDrafts.length} 张闪卡导入牌组，现在即可开始复习。`);
  };

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold text-[#0F172A]">文本一键制卡</h1>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            粘贴课堂笔记、文章段落或 Markdown 提纲，离线自动切分为问答卡与{' '}
            <span className="font-mono">{'{{c1::关键词}}'}</span> 挖空卡
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSourceNotes(SAMPLE_NOTE_TEMPLATE);
            setStatusMessage('已填入示例笔记，点击「智能拆解为闪卡」即可体验。');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#0F172A] hover:bg-white"
        >
          <FileText className="h-3.5 w-3.5" />
          填入示例笔记
        </button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[#E5E7EB] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Left: Input notes */}
        <div className="flex flex-col p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="source-notes-input"
              className="text-sm font-medium text-[#0F172A]"
            >
              原始笔记文本
            </label>
            <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-0.5 text-xs">
              {(
                [
                  { id: 'auto', label: '智能混合' },
                  { id: 'qa', label: '仅问答卡' },
                  { id: 'cloze', label: '仅挖空卡' },
                ] as Array<{ id: GenerationMode; label: string }>
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setMode(option.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    mode === option.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            id="source-notes-input"
            value={sourceNotes}
            onChange={(e) => setSourceNotes(e.target.value)}
            placeholder={
              '支持以下任意格式：\n1. Markdown 标题 + 正文段落\n2. 术语：定义解释（或 术语 - 解释）\n3. 问：... / 答：...\n4. 使用 **加粗重点** 或 {{c1::关键词}} 自动挖空'
            }
            className="min-h-[280px] flex-1 resize-none rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
          />

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">
              已输入 {sourceNotes.length} 字 · 本地即时解析
            </span>
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {isGenerating ? '正在拆解...' : '智能拆解为闪卡'}
            </button>
          </div>
        </div>

        {/* Right: Generated drafts */}
        <div className="flex min-h-0 flex-col bg-[#F9FAFB] p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium text-[#0F172A]">
              闪卡草稿预览（已选 {selectedDrafts.length} / {drafts.length}）
            </div>
            {drafts.length > 0 && (
              <button
                type="button"
                onClick={() => setDrafts([])}
                className="text-xs text-[#94A3B8] hover:text-[#0F172A]"
              >
                清空草稿
              </button>
            )}
          </div>

          {statusMessage && (
            <div className="mb-3 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#475569]">
              {statusMessage}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {drafts.length === 0 ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] bg-white p-6 text-center">
                <Sparkles className="h-7 w-7 text-[#94A3B8]" />
                <p className="mt-2 text-sm font-medium text-[#475569]">
                  拆解后的闪卡草稿将显示在这里
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  你可以自由修改题面与答案、切换问答/挖空类型，再一键存入指定牌组
                </p>
              </div>
            ) : (
              drafts.map((draft, index) => (
                <div
                  key={draft.id}
                  className={`rounded-xl border bg-white p-4 transition-colors ${
                    draft.selected ? 'border-[#0F172A]/30' : 'border-[#E5E7EB] opacity-60'
                  }`}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`选择第 ${index + 1} 张草稿`}
                        onClick={() => toggleDraft(draft.id)}
                        className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                          draft.selected
                            ? 'border-[#0F172A] bg-[#0F172A] text-white'
                            : 'border-[#E5E7EB] bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-medium text-[#94A3B8]">
                        #{index + 1}
                      </span>
                      <select
                        value={draft.type}
                        aria-label="卡片类型"
                        onChange={(e) =>
                          updateDraftField(draft.id, 'type', e.target.value)
                        }
                        className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                      >
                        <option value="qa">问答卡</option>
                        <option value="cloze">挖空卡</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      aria-label="移除该草稿"
                      onClick={() => removeDraft(draft.id)}
                      className="rounded p-1 text-[#94A3B8] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={draft.front}
                      aria-label="题面"
                      onChange={(e) =>
                        updateDraftField(draft.id, 'front', e.target.value)
                      }
                      className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-sm font-medium text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={draft.back}
                      aria-label="答案"
                      onChange={(e) =>
                        updateDraftField(draft.id, 'back', e.target.value)
                      }
                      className="w-full resize-none rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs leading-relaxed text-[#475569] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Import footer */}
          {drafts.length > 0 && (
            <div className="mt-4 space-y-2.5 border-t border-[#E5E7EB] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={targetDeckId}
                  aria-label="选择目标牌组"
                  onChange={(e) => setTargetDeckId(e.target.value)}
                  className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                >
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      导入到：{d.name}
                    </option>
                  ))}
                  <option value="__new__">+ 创建为新牌组</option>
                </select>

                {(targetDeckId === '__new__' || decks.length === 0) && (
                  <input
                    type="text"
                    value={newDeckName}
                    onChange={(e) => setNewDeckName(e.target.value)}
                    placeholder="输入新牌组名称"
                    className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:outline-none"
                  />
                )}
              </div>

              <button
                type="button"
                onClick={handleImport}
                disabled={selectedDrafts.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <FolderPlus className="h-4 w-4" />
                一键导入所选 {selectedDrafts.length} 张闪卡
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
