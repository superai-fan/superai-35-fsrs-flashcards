import React from 'react';
import { BookMarked, FolderPlus, Layers, LineChart, Sparkles } from 'lucide-react';

interface EmptyStateProps {
  onCreateDeck: () => void;
  onGoGenerate: () => void;
  onLoadSamples: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onCreateDeck,
  onGoGenerate,
  onLoadSamples,
}) => {
  return (
    <div className="flex h-full items-center justify-center bg-white p-8">
      <div className="w-full max-w-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F9FAFB]">
            <img
              src="./superai-icon.svg"
              alt="SuperAI 记忆闪卡官"
              className="h-7 w-7 rounded"
            />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            欢迎使用 SuperAI 记忆闪卡官
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#475569]">
            基于 FSRS-5 科学间隔重复模型，自动测算每张卡片的记忆稳定度与最佳复习时机。先从创建你的第一个牌组或粘贴学习笔记开始吧。
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreateDeck}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              <FolderPlus className="h-4 w-4" />
              新建牌组
            </button>
            <button
              type="button"
              onClick={onGoGenerate}
              className="inline-flex items-center gap-2 rounded-lg border border-[#0F172A] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F9FAFB]"
            >
              <Sparkles className="h-4 w-4" />
              文本一键制卡
            </button>
            <button
              type="button"
              onClick={onLoadSamples}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5 text-sm font-medium text-[#475569] transition-colors hover:border-[#0F172A] hover:text-[#0F172A]"
            >
              <BookMarked className="h-4 w-4" />
              载入示例牌组
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A]">
              <Layers className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-[#0F172A]">问答与挖空双卡型</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              原生支持标准问答卡与 <span className="font-mono">{'{{c1::关键词}}'}</span> 挖空语法，Space 翻面、1–4 快捷评分。
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A]">
              <Sparkles className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-[#0F172A]">离线笔记一键拆卡</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              直接粘贴课堂笔记、文章摘要或重点条目，无需联网即可智能拆解为结构化闪卡草稿。
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#16A34A]">
              <LineChart className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-[#0F172A]">FSRS-5 精准排期</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              实时预测下次复习间隔、记忆稳定度与遗忘曲线，并支持导出 Anki 兼容文件。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
