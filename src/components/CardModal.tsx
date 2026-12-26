import React, { useEffect, useRef, useState } from 'react';
import { Brackets, X } from 'lucide-react';
import type { CardType, Deck, Flashcard } from '../types/flashcard';

interface CardModalProps {
  open: boolean;
  decks: Deck[];
  defaultDeckId: string | null;
  editingCard: Flashcard | null;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    deckId: string;
    type: CardType;
    front: string;
    back: string;
    tags: string[];
  }) => void;
}

export const CardModal: React.FC<CardModalProps> = ({
  open,
  decks,
  defaultDeckId,
  editingCard,
  onClose,
  onSave,
}) => {
  const [deckId, setDeckId] = useState(defaultDeckId || decks[0]?.id || '');
  const [type, setType] = useState<CardType>('qa');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const frontRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingCard) {
      setDeckId(editingCard.deckId);
      setType(editingCard.type);
      setFront(editingCard.front);
      setBack(editingCard.back);
      setTagsInput(editingCard.tags.join(' '));
    } else {
      setDeckId(defaultDeckId || decks[0]?.id || '');
      setType('qa');
      setFront('');
      setBack('');
      setTagsInput('');
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, editingCard, defaultDeckId, decks, onClose]);

  if (!open) return null;

  const wrapSelectionAsCloze = () => {
    const el = frontRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = front.slice(start, end).trim();
    const existingCount = Array.from(front.matchAll(/\{\{c(\d+)::/g)).length;
    const nextIdx = existingCount + 1;

    if (selected) {
      const updated =
        front.slice(0, start) +
        `{{c${nextIdx}::${selected}}}` +
        front.slice(end);
      setFront(updated);
      setType('cloze');
      if (!back.trim()) {
        setBack(selected);
      }
    } else {
      setFront((prev) => `${prev}{{c${nextIdx}::关键词}}`);
      setType('cloze');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim() || !deckId) return;
    const tags = tagsInput
      .split(/[\s,，]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    onSave({
      id: editingCard?.id,
      deckId,
      type,
      front: front.trim(),
      back: back.trim(),
      tags,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/25 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingCard ? '编辑闪卡' : '新建闪卡'}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">
            {editingCard ? '编辑闪卡' : '新建闪卡'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                所属牌组
              </label>
              <select
                value={deckId}
                onChange={(e) => setDeckId(e.target.value)}
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                卡片类型
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setType('qa')}
                  className={`rounded-md py-1.5 font-medium ${
                    type === 'qa'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  问答卡
                </button>
                <button
                  type="button"
                  onClick={() => setType('cloze')}
                  className={`rounded-md py-1.5 font-medium ${
                    type === 'cloze'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  挖空卡
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-[#475569]">
                {type === 'cloze' ? '挖空题面（支持 {{c1::关键词}}）' : '正面问题'}
              </label>
              <button
                type="button"
                onClick={wrapSelectionAsCloze}
                className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#0F172A] hover:border-[#0F172A]"
              >
                <Brackets className="h-3 w-3" />
                选中文本设为挖空
              </button>
            </div>
            <textarea
              ref={frontRef}
              required
              rows={3}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder={
                type === 'cloze'
                  ? '例如：FSRS-5 通过 {{c1::稳定度}} 与 {{c2::难度}} 预测最佳复习时间。'
                  : '输入要回忆的问题或知识点提示...'
              }
              className="w-full resize-none rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              {type === 'cloze' ? '补充解析' : '背面答案'}
            </label>
            <textarea
              required
              rows={3}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="输入标准答案、例句或记忆助记..."
              className="w-full resize-none rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              标签（空格或逗号分隔，选填）
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="例如：高频 易错 冲刺"
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              保存卡片
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
