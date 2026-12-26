import React from 'react';
import {
  BookOpen,
  FilePlus2,
  FolderPlus,
  Layers,
  LineChart,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, Deck, Flashcard } from '../types/flashcard';
import { isCardDue } from '../lib/fsrs5';

interface SidebarProps {
  decks: Deck[];
  cards: Flashcard[];
  activeDeckId: string | null;
  activeTab: ActiveTab;
  desiredRetention: number;
  onSelectDeck: (deckId: string) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenNewDeck: () => void;
  onDeleteDeck: (deckId: string) => void;
  onChangeRetention: (value: number) => void;
  onOpenSettings: () => void;
  onLoadSamples: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'review', label: '今日复习', icon: BookOpen },
  { id: 'generate', label: '文本一键制卡', icon: Sparkles },
  { id: 'library', label: '卡片库与导出', icon: Layers },
  { id: 'analytics', label: '遗忘曲线看板', icon: LineChart },
];

export const Sidebar: React.FC<SidebarProps> = ({
  decks,
  cards,
  activeDeckId,
  activeTab,
  desiredRetention,
  onSelectDeck,
  onSelectTab,
  onOpenNewDeck,
  onDeleteDeck,
  onChangeRetention,
  onOpenSettings,
  onLoadSamples,
}) => {
  const now = new Date();

  return (
    <aside className="flex h-full w-[264px] shrink-0 flex-col border-r border-[#E5E7EB] bg-[#F9FAFB]">
      {/* Brand header */}
      <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] px-4 py-3.5">
        <img
          src="./superai-icon.svg"
          alt="SuperAI 记忆闪卡官"
          className="h-7 w-7 shrink-0 rounded-md"
        />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold tracking-tight text-[#0F172A]">
            SuperAI 记忆闪卡官
          </div>
          <div className="truncate text-[11px] text-[#94A3B8]">
            FSRS-5 科学间隔重复工作台
          </div>
        </div>
      </div>

      {/* Primary navigation */}
      <nav className="space-y-1 border-b border-[#E5E7EB] p-3" aria-label="主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Deck list */}
      <div className="flex min-h-0 flex-1 flex-col p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-medium text-[#94A3B8]">
            我的牌组（{decks.length}）
          </span>
          <button
            type="button"
            onClick={onOpenNewDeck}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F172A]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            新建
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
          {decks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#E5E7EB] bg-white p-3 text-center">
              <p className="text-xs text-[#94A3B8]">暂无牌组</p>
              <button
                type="button"
                onClick={onLoadSamples}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#0F172A] underline-offset-2 hover:underline"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                载入示例牌组
              </button>
            </div>
          ) : (
            decks.map((deck) => {
              const deckCards = cards.filter((c) => c.deckId === deck.id);
              const dueCount = deckCards.filter((c) => isCardDue(c, now)).length;
              const selected = deck.id === activeDeckId;

              return (
                <div
                  key={deck.id}
                  className={`group flex items-center justify-between rounded-lg border px-2.5 py-2 transition-colors ${
                    selected
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-transparent bg-transparent text-[#0F172A] hover:border-[#E5E7EB] hover:bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDeck(deck.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-medium">{deck.name}</div>
                    <div
                      className={`mt-0.5 flex items-center gap-2 text-[11px] ${
                        selected ? 'text-white/75' : 'text-[#94A3B8]'
                      }`}
                    >
                      <span>共 {deckCards.length} 张</span>
                      <span>·</span>
                      <span
                        className={
                          dueCount > 0
                            ? selected
                              ? 'font-medium text-white'
                              : 'font-medium text-[#0F172A]'
                            : selected
                              ? 'text-emerald-300'
                              : 'text-[#16A34A]'
                        }
                      >
                        {dueCount > 0 ? `待复习 ${dueCount}` : '今日已清零'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    title="删除牌组"
                    aria-label={`删除牌组 ${deck.name}`}
                    onClick={() => onDeleteDeck(deck.id)}
                    className={`ml-1 rounded p-1 opacity-0 transition-opacity group-hover:opacity-100 ${
                      selected
                        ? 'text-white/70 hover:bg-white/10 hover:text-white'
                        : 'text-[#94A3B8] hover:bg-[#F9FAFB] hover:text-[#0F172A]'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Desired retention quick control + settings */}
      <div className="space-y-3 border-t border-[#E5E7EB] bg-white p-3.5">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-[#475569]">目标记忆保留率</span>
            <span className="font-mono font-semibold text-[#0F172A]">
              {Math.round(desiredRetention * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.8}
            max={0.97}
            step={0.01}
            value={desiredRetention}
            aria-label="目标记忆保留率"
            onChange={(e) => onChangeRetention(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E5E7EB] accent-[#0F172A]"
          />
          <div className="mt-1 flex justify-between text-[10px] text-[#94A3B8]">
            <span>80% 轻松</span>
            <span>90% 推荐</span>
            <span>97% 冲刺</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-white"
        >
          <Settings className="h-3.5 w-3.5" />
          偏好与服务设置
        </button>
      </div>
    </aside>
  );
};
