import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { Deck, Flashcard, FsrsRatingNumber } from '../types/flashcard';
import {
  computeCardRetrievability,
  isCardDue,
  previewCardSchedule,
  RATING_META,
} from '../lib/fsrs5';
import { ClozeText } from './ClozeText';

interface ReviewStageProps {
  deck: Deck;
  deckCards: Flashcard[];
  desiredRetention: number;
  todayReviewedCount: number;
  onRateCard: (cardId: string, rating: FsrsRatingNumber) => void;
  onAddCard: () => void;
  onEditCard: (card: Flashcard) => void;
  onGoGenerate: () => void;
}

const STATE_LABEL: Record<Flashcard['state'], string> = {
  new: '新卡片',
  learning: '初学巩固',
  review: '间隔复习',
  relearning: '遗忘重学',
};

export const ReviewStage: React.FC<ReviewStageProps> = ({
  deck,
  deckCards,
  desiredRetention,
  todayReviewedCount,
  onRateCard,
  onAddCard,
  onEditCard,
  onGoGenerate,
}) => {
  const [studyAhead, setStudyAhead] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  // Reset studyAhead and flip state when switching decks
  useEffect(() => {
    setStudyAhead(false);
    setRevealed(false);
    setLastFeedback(null);
  }, [deck.id]);

  const now = new Date();
  const dueQueue = useMemo(() => {
    const filtered = studyAhead
      ? [...deckCards]
      : deckCards.filter((card) => isCardDue(card, now));
    return filtered.sort((a, b) => {
      if (a.state === 'relearning' && b.state !== 'relearning') return -1;
      if (b.state === 'relearning' && a.state !== 'relearning') return 1;
      return new Date(a.due).getTime() - new Date(b.due).getTime();
    });
  }, [deckCards, studyAhead, todayReviewedCount]);

  const currentCard = dueQueue[0] ?? null;

  const previews = useMemo(() => {
    if (!currentCard) return null;
    return previewCardSchedule(currentCard, new Date(), desiredRetention);
  }, [currentCard, desiredRetention]);

  const currentRetrievability = useMemo(() => {
    if (!currentCard) return 1;
    return computeCardRetrievability(currentCard, new Date());
  }, [currentCard]);

  const handleRate = (rating: FsrsRatingNumber) => {
    if (!currentCard || !previews) return;
    const chosen = previews[rating];
    onRateCard(currentCard.id, rating);
    setRevealed(false);
    setLastFeedback(
      `已评为「${chosen.label}」· 下次复习：${chosen.intervalLabel} · 新稳定度 ${chosen.stability.toFixed(1)} 天`,
    );
  };

  // Keyboard shortcuts: Space to flip, 1/2/3/4 to rate when revealed
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!currentCard) return;

      if (event.code === 'Space') {
        event.preventDefault();
        setRevealed((prev) => !prev);
      } else if (revealed && ['1', '2', '3', '4'].includes(event.key)) {
        event.preventDefault();
        handleRate(Number(event.key) as FsrsRatingNumber);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, revealed, previews]);

  const dueCount = deckCards.filter((c) => isCardDue(c, now)).length;

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Top status bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-6 py-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-semibold text-[#0F172A]">{deck.name}</h1>
            <span className="rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-0.5 text-xs font-medium text-[#475569]">
              共 {deckCards.length} 张
            </span>
          </div>
          {deck.description && (
            <p className="mt-0.5 text-xs text-[#94A3B8]">{deck.description}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-4 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-1.5 text-xs">
            <span className="text-[#475569]">
              待复习{' '}
              <strong className="font-mono text-[#0F172A]">{dueCount}</strong>
            </span>
            <span className="text-[#E5E7EB]">|</span>
            <span className="text-[#475569]">
              今日已完成{' '}
              <strong className="font-mono text-[#16A34A]">
                {todayReviewedCount}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onAddCard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            新建卡片
          </button>
        </div>
      </header>

      {/* Main stage */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8">
        {deckCards.length === 0 ? (
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-8 text-center">
            <h2 className="text-base font-semibold text-[#0F172A]">
              该牌组还没有卡片
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              手动添加单张问答/挖空卡，或粘贴学习笔记批量生成闪卡。
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onAddCard}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                添加第一张卡片
              </button>
              <button
                type="button"
                onClick={onGoGenerate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:border-[#0F172A]"
              >
                <Sparkles className="h-4 w-4" />
                文本一键制卡
              </button>
            </div>
          </div>
        ) : !currentCard ? (
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#16A34A]" />
            <h2 className="mt-3 text-lg font-semibold text-[#0F172A]">
              今日到期复习已全部完成
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              你已按 FSRS-5 计划完成本牌组所有待复习卡片，大脑将在最佳遗忘临界点前再次收到提醒。
            </p>
            {lastFeedback && (
              <div className="mt-4 rounded-lg border border-[#16A34A]/20 bg-[#16A34A]/5 px-3 py-2 text-xs text-[#16A34A]">
                {lastFeedback}
              </div>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setStudyAhead(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                <RotateCcw className="h-4 w-4" />
                提前复习全部卡片
              </button>
              <button
                type="button"
                onClick={onGoGenerate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:border-[#0F172A]"
              >
                <Sparkles className="h-4 w-4" />
                继续导入新笔记
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-2xl">
            {/* Feedback toast banner */}
            {lastFeedback && (
              <div className="mb-3 flex items-center justify-between rounded-lg border border-[#16A34A]/25 bg-[#16A34A]/5 px-3.5 py-2 text-xs text-[#16A34A]">
                <span>{lastFeedback}</span>
                <button
                  type="button"
                  onClick={() => setLastFeedback(null)}
                  className="text-[#16A34A]/70 hover:text-[#16A34A]"
                >
                  知道了
                </button>
              </div>
            )}

            {/* Flashcard surface */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
              {/* Card top meta */}
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-3">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#0F172A] px-2 py-0.5 text-[11px] font-medium text-white">
                    {currentCard.type === 'cloze' ? '挖空卡' : '问答卡'}
                  </span>
                  <span className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                    {STATE_LABEL[currentCard.state]}
                  </span>
                  {currentCard.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] text-[#94A3B8]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#94A3B8]">
                    队列剩余 {dueQueue.length} 张
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditCard(currentCard)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#475569] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    编辑
                  </button>
                </div>
              </div>

              {/* Card body */}
              <div className="min-h-[240px] px-8 py-8">
                <div className="mb-2 text-xs font-medium text-[#94A3B8]">
                  {currentCard.type === 'cloze' ? '请回忆挖空处内容' : '问题'}
                </div>
                <div className="text-lg font-medium leading-relaxed text-[#0F172A]">
                  {currentCard.type === 'cloze' ? (
                    <ClozeText text={currentCard.front} revealed={revealed} />
                  ) : (
                    currentCard.front
                  )}
                </div>

                {revealed && (
                  <div className="mt-6 border-t border-[#E5E7EB] pt-5">
                    <div className="mb-2 text-xs font-medium text-[#16A34A]">
                      {currentCard.type === 'cloze' ? '要点解析' : '参考答案'}
                    </div>
                    <div className="whitespace-pre-wrap text-base leading-relaxed text-[#475569]">
                      {currentCard.back}
                    </div>
                  </div>
                )}
              </div>

              {/* FSRS-5 live telemetry footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-6 py-2.5 text-xs text-[#475569]">
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    记忆稳定度{' '}
                    <strong className="font-mono text-[#0F172A]">
                      {currentCard.stability > 0
                        ? `${currentCard.stability.toFixed(1)} 天`
                        : '首次学习'}
                    </strong>
                  </span>
                  <span>
                    记忆难度{' '}
                    <strong className="font-mono text-[#0F172A]">
                      {currentCard.difficulty > 0
                        ? `${currentCard.difficulty.toFixed(2)} / 10`
                        : '待评估'}
                    </strong>
                  </span>
                  <span>
                    当前回忆概率{' '}
                    <strong className="font-mono text-[#16A34A]">
                      {Math.round(currentRetrievability * 100)}%
                    </strong>
                  </span>
                  <span>
                    累计复习{' '}
                    <strong className="font-mono text-[#0F172A]">
                      {currentCard.reps} 次
                    </strong>
                  </span>
                </div>
                <span className="text-[11px] text-[#94A3B8]">
                  Space 翻面 · 1–4 评分
                </span>
              </div>
            </div>

            {/* Action area */}
            <div className="mt-5">
              {!revealed ? (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-6 py-3.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
                >
                  <Eye className="h-4 w-4" />
                  显示答案（Space）
                </button>
              ) : (
                previews && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {([1, 2, 3, 4] as FsrsRatingNumber[]).map((rating) => {
                      const meta = RATING_META[rating];
                      const preview = previews[rating];
                      const isGood = rating === 3;
                      const isEasy = rating === 4;
                      return (
                        <button
                          key={rating}
                          type="button"
                          onClick={() => handleRate(rating)}
                          className={`group flex flex-col items-center rounded-xl border px-3 py-3 transition-colors ${
                            isGood
                              ? 'border-[#0F172A] bg-[#0F172A] text-white hover:opacity-95'
                              : isEasy
                                ? 'border-[#16A34A]/40 bg-white text-[#0F172A] hover:border-[#16A34A] hover:bg-[#16A34A]/5'
                                : 'border-[#E5E7EB] bg-white text-[#0F172A] hover:border-[#0F172A] hover:bg-[#F9FAFB]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-mono font-semibold ${
                                isGood
                                  ? 'bg-white/15 text-white'
                                  : 'bg-[#F9FAFB] text-[#475569] border border-[#E5E7EB]'
                              }`}
                            >
                              {meta.shortcut}
                            </span>
                            <span className="text-sm font-semibold">
                              {meta.label}
                            </span>
                          </div>
                          <span
                            className={`mt-1 text-xs font-mono font-medium ${
                              isGood
                                ? 'text-white/90'
                                : isEasy
                                  ? 'text-[#16A34A]'
                                  : 'text-[#475569]'
                            }`}
                          >
                            {preview.intervalLabel}
                          </span>
                          <span
                            className={`mt-0.5 text-[10px] ${
                              isGood ? 'text-white/65' : 'text-[#94A3B8]'
                            }`}
                          >
                            {meta.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
