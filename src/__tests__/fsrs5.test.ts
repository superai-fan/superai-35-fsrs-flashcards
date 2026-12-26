import { describe, expect, it } from 'vitest';
import {
  applyCardReview,
  buildForgettingCurveData,
  forgettingCurve,
  initDifficulty,
  initStability,
  nextInterval,
  nextMemoryState,
  previewCardSchedule,
} from '../lib/fsrs5';
import { exportCardsToAnkiTsv, exportCardsToCsv } from '../lib/exporter';
import type { Flashcard } from '../types/flashcard';

function makeNewCard(): Flashcard {
  const now = new Date('2026-05-01T08:00:00.000Z').toISOString();
  return {
    id: 'card-test-1',
    deckId: 'deck-test-1',
    type: 'qa',
    front: '什么是 FSRS-5？',
    back: '基于三成分记忆模型的开源间隔重复调度算法。',
    tags: ['记忆科学'],
    state: 'new',
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    due: now,
    lastReview: null,
    createdAt: now,
  };
}

describe('FSRS-5 调度算法数学性质', () => {
  it('新卡片初始稳定度随评分严格递增，初始难度随评分严格递减', () => {
    const s1 = initStability(1);
    const s2 = initStability(2);
    const s3 = initStability(3);
    const s4 = initStability(4);
    expect(s1).toBeLessThan(s2);
    expect(s2).toBeLessThan(s3);
    expect(s3).toBeLessThan(s4);

    const d1 = initDifficulty(1);
    const d2 = initDifficulty(2);
    const d3 = initDifficulty(3);
    const d4 = initDifficulty(4);
    expect(d1).toBeGreaterThan(d2);
    expect(d2).toBeGreaterThan(d3);
    expect(d3).toBeGreaterThan(d4);
  });

  it('遗忘曲线随经过天数严格递减且在 t=S 时约等于 90%', () => {
    const stability = 10;
    const r0 = forgettingCurve(0, stability);
    const r5 = forgettingCurve(5, stability);
    const r10 = forgettingCurve(10, stability);
    const r30 = forgettingCurve(30, stability);

    expect(r0).toBe(1);
    expect(r5).toBeGreaterThan(r10);
    expect(r10).toBeGreaterThan(r30);
    expect(r10).toBeCloseTo(0.9, 2);
  });

  it('提高目标记忆保留率会缩短或维持下次复习间隔', () => {
    const interval85 = nextInterval(12, 0.85);
    const interval90 = nextInterval(12, 0.9);
    const interval95 = nextInterval(12, 0.95);

    expect(interval85).toBeGreaterThanOrEqual(interval90);
    expect(interval90).toBeGreaterThanOrEqual(interval95);
  });

  it('复习后四档评分稳定度与间隔保持单调递增', () => {
    const reviewed = { stability: 5.0, difficulty: 5.5 };
    const stAgain = nextMemoryState(reviewed, 5, 1);
    const stHard = nextMemoryState(reviewed, 5, 2);
    const stGood = nextMemoryState(reviewed, 5, 3);
    const stEasy = nextMemoryState(reviewed, 5, 4);

    expect(stAgain.stability).toBeLessThan(stHard.stability);
    expect(stHard.stability).toBeLessThan(stGood.stability);
    expect(stGood.stability).toBeLessThan(stEasy.stability);

    const card = makeNewCard();
    const now = new Date('2026-05-01T08:00:00.000Z');
    const previews = previewCardSchedule(card, now, 0.9);
    expect(previews[1].scheduledDays).toBe(0);
    expect(previews[2].scheduledDays).toBeLessThanOrEqual(previews[3].scheduledDays);
    expect(previews[3].scheduledDays).toBeLessThan(previews[4].scheduledDays);

    const { updatedCard } = applyCardReview(card, 3, now, 0.9);
    expect(updatedCard.reps).toBe(1);
    expect(updatedCard.state).toBe('review');
    expect(updatedCard.stability).toBeCloseTo(3.173, 2);
  });

  it('生成遗忘曲线与 Anki TSV / CSV 导出格式正确', () => {
    const curve = buildForgettingCurveData(5, 14, 0.9, 10);
    expect(curve).toHaveLength(11);
    expect(curve[0].currentRetention).toBe(100);
    expect(curve[10].afterGoodRetention).toBeGreaterThan(
      curve[10].currentRetention,
    );

    const card = makeNewCard();
    const tsv = exportCardsToAnkiTsv([card]);
    expect(tsv).toContain('#separator:tab');
    expect(tsv).toContain(`${card.front}\t${card.back}\t记忆科学`);

    const csv = exportCardsToCsv([card]);
    expect(csv).toContain('题面,答案与解析,卡片类型');
    expect(csv).toContain(card.front);
  });
});
