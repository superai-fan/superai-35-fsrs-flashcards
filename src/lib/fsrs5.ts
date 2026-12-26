import type {
  CardState,
  Flashcard,
  FsrsMemoryState,
  FsrsRatingName,
  FsrsRatingNumber,
} from '../types/flashcard';

export const FSRS5_DECAY = 0.5;
export const FSRS5_FACTOR = 19 / 81;

export const FSRS5_BOUNDS = Object.freeze({
  sMin: 0.01,
  sMax: 36500.0,
  dMin: 1.0,
  dMax: 10.0,
});

/**
 * Default 19 parameters for FSRS-5 (MIT, open-spaced-repetition/ts-fsrs)
 */
export const FSRS5_DEFAULT_WEIGHTS: readonly number[] = Object.freeze([
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655,
  0.6621,
]);

export const RATING_META: Record<
  FsrsRatingNumber,
  { name: FsrsRatingName; label: string; shortcut: string; hint: string }
> = {
  1: { name: 'Again', label: '重来', shortcut: '1', hint: '完全遗忘' },
  2: { name: 'Hard', label: '困难', shortcut: '2', hint: '吃力想起' },
  3: { name: 'Good', label: '良好', shortcut: '3', hint: '正常回忆' },
  4: { name: 'Easy', label: '简单', shortcut: '4', hint: '轻松秒答' },
};

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function roundTo(value: number, decimals = 8): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function forgettingCurve(elapsedDays: number, stability: number): number {
  if (stability <= 0) {
    return elapsedDays <= 0 ? 1 : 0;
  }
  const t = Math.max(0, elapsedDays);
  return roundTo(
    Math.pow(1 + (FSRS5_FACTOR * t) / stability, -FSRS5_DECAY),
    8,
  );
}

export function initStability(
  rating: FsrsRatingNumber,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): number {
  return clamp(weights[rating - 1], FSRS5_BOUNDS.sMin, FSRS5_BOUNDS.sMax);
}

export function initDifficulty(
  rating: FsrsRatingNumber,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): number {
  const d = weights[4] - Math.exp((rating - 1) * weights[5]) + 1;
  return clamp(roundTo(d, 8), FSRS5_BOUNDS.dMin, FSRS5_BOUNDS.dMax);
}

export function linearDamping(deltaD: number, oldD: number): number {
  return roundTo((deltaD * (10 - oldD)) / 9, 8);
}

export function meanReversion(
  init: number,
  current: number,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): number {
  return roundTo(weights[7] * init + (1 - weights[7]) * current, 8);
}

export function nextDifficulty(
  difficulty: number,
  rating: FsrsRatingNumber,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): number {
  const deltaD = -weights[6] * (rating - 3);
  const nextD = difficulty + linearDamping(deltaD, difficulty);
  return clamp(
    meanReversion(initDifficulty(4, weights), nextD, weights),
    FSRS5_BOUNDS.dMin,
    FSRS5_BOUNDS.dMax,
  );
}

export function nextRecallStability(
  difficulty: number,
  stability: number,
  retrievability: number,
  rating: FsrsRatingNumber,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): number {
  const hardPenalty = rating === 2 ? weights[15] : 1;
  const easyBonus = rating === 4 ? weights[16] : 1;
  const factor =
    1 +
    Math.exp(weights[8]) *
      (11 - difficulty) *
      Math.pow(stability, -weights[9]) *
      (Math.exp((1 - retrievability) * weights[10]) - 1) *
      hardPenalty *
      easyBonus;
  return roundTo(
    clamp(stability * factor, FSRS5_BOUNDS.sMin, FSRS5_BOUNDS.sMax),
    8,
  );
}

export function nextForgetStability(
  difficulty: number,
  stability: number,
  retrievability: number,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): number {
  const val =
    weights[11] *
    Math.pow(difficulty, -weights[12]) *
    (Math.pow(stability + 1, weights[13]) - 1) *
    Math.exp((1 - retrievability) * weights[14]);
  return roundTo(clamp(val, FSRS5_BOUNDS.sMin, FSRS5_BOUNDS.sMax), 8);
}

export function nextShortTermStability(
  stability: number,
  rating: FsrsRatingNumber,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): number {
  const val = stability * Math.exp(weights[17] * (rating - 3 + weights[18]));
  return roundTo(clamp(val, FSRS5_BOUNDS.sMin, FSRS5_BOUNDS.sMax), 8);
}

export function nextInterval(
  stability: number,
  desiredRetention = 0.9,
): number {
  const r = clamp(desiredRetention, 0.7, 0.99);
  const intervalModifier = roundTo(
    (Math.pow(r, 1 / -FSRS5_DECAY) - 1) / FSRS5_FACTOR,
    8,
  );
  return Math.max(Math.round(stability * intervalModifier), 1);
}

export function nextMemoryState(
  memoryState: FsrsMemoryState | null,
  elapsedDays: number,
  rating: FsrsRatingNumber,
  enableShortTerm = true,
  weights: readonly number[] = FSRS5_DEFAULT_WEIGHTS,
): FsrsMemoryState {
  const d = memoryState?.difficulty ?? 0;
  const s = memoryState?.stability ?? 0;

  if (d === 0 && s === 0) {
    return {
      difficulty: initDifficulty(rating, weights),
      stability: initStability(rating, weights),
    };
  }

  const t = Math.max(0, elapsedDays);
  const r = forgettingCurve(t, s);
  let newS: number;

  if (t === 0 && enableShortTerm) {
    newS = nextShortTermStability(s, rating, weights);
  } else if (rating === 1) {
    const sAfterFail = nextForgetStability(d, s, r, weights);
    const w17 = enableShortTerm ? weights[17] : 0;
    const w18 = enableShortTerm ? weights[18] : 0;
    const nextSMin = s / Math.exp(w17 * w18);
    newS = clamp(roundTo(nextSMin, 8), FSRS5_BOUNDS.sMin, sAfterFail);
  } else {
    newS = nextRecallStability(d, s, r, rating, weights);
  }

  const newD = nextDifficulty(d, rating, weights);
  return { difficulty: newD, stability: newS };
}

export interface SchedulePreview {
  rating: FsrsRatingNumber;
  ratingName: FsrsRatingName;
  label: string;
  nextState: CardState;
  stability: number;
  difficulty: number;
  retrievabilityNow: number;
  scheduledDays: number;
  intervalLabel: string;
  due: string;
}

export function computeElapsedDays(card: Flashcard, now: Date): number {
  if (!card.lastReview || card.state === 'new') {
    return 0;
  }
  const diffMs = now.getTime() - new Date(card.lastReview).getTime();
  return Math.max(0, roundTo(diffMs / MS_PER_DAY, 4));
}

export function computeCardRetrievability(card: Flashcard, now: Date): number {
  if (card.state === 'new' || card.stability <= 0) {
    return 1;
  }
  const elapsed = computeElapsedDays(card, now);
  return forgettingCurve(elapsed, card.stability);
}

export function formatIntervalLabel(scheduledDays: number, isShortRetry: boolean): string {
  if (isShortRetry || scheduledDays <= 0) {
    return '10 分钟';
  }
  if (scheduledDays < 30) {
    return `${scheduledDays} 天`;
  }
  if (scheduledDays < 365) {
    const months = roundTo(scheduledDays / 30, 1);
    return `${months} 个月`;
  }
  const years = roundTo(scheduledDays / 365, 1);
  return `${years} 年`;
}

export function previewCardSchedule(
  card: Flashcard,
  now: Date = new Date(),
  desiredRetention = 0.9,
): Record<FsrsRatingNumber, SchedulePreview> {
  const isNew = card.state === 'new' || (card.stability === 0 && card.difficulty === 0);
  const elapsedDays = isNew ? 0 : computeElapsedDays(card, now);
  const retrievabilityNow = isNew
    ? 1
    : forgettingCurve(elapsedDays, card.stability);

  const memoryInput: FsrsMemoryState | null = isNew
    ? null
    : { stability: card.stability, difficulty: card.difficulty };

  const rawStates: Record<FsrsRatingNumber, FsrsMemoryState> = {
    1: nextMemoryState(memoryInput, elapsedDays, 1),
    2: nextMemoryState(memoryInput, elapsedDays, 2),
    3: nextMemoryState(memoryInput, elapsedDays, 3),
    4: nextMemoryState(memoryInput, elapsedDays, 4),
  };

  const hardRawDays = nextInterval(rawStates[2].stability, desiredRetention);
  const goodRawDays = nextInterval(rawStates[3].stability, desiredRetention);
  const easyRawDays = nextInterval(rawStates[4].stability, desiredRetention);

  const hardDays = Math.max(1, hardRawDays);
  const goodDays = Math.max(goodRawDays, hardDays);
  const easyDays = Math.max(easyRawDays, goodDays + 1);

  const daysByRating: Record<FsrsRatingNumber, number> = {
    1: 0,
    2: hardDays,
    3: goodDays,
    4: easyDays,
  };

  const result = {} as Record<FsrsRatingNumber, SchedulePreview>;

  ([1, 2, 3, 4] as FsrsRatingNumber[]).forEach((rating) => {
    const st = rawStates[rating];
    const scheduledDays = daysByRating[rating];
    const isShortRetry = rating === 1;
    const dueMs = isShortRetry
      ? now.getTime() + 10 * MS_PER_MINUTE
      : now.getTime() + scheduledDays * MS_PER_DAY;

    let nextCardState: CardState;
    if (rating === 1) {
      nextCardState = isNew ? 'learning' : 'relearning';
    } else {
      nextCardState = 'review';
    }

    result[rating] = {
      rating,
      ratingName: RATING_META[rating].name,
      label: RATING_META[rating].label,
      nextState: nextCardState,
      stability: roundTo(st.stability, 4),
      difficulty: roundTo(st.difficulty, 4),
      retrievabilityNow: roundTo(retrievabilityNow, 4),
      scheduledDays,
      intervalLabel: formatIntervalLabel(scheduledDays, isShortRetry),
      due: new Date(dueMs).toISOString(),
    };
  });

  return result;
}

export function applyCardReview(
  card: Flashcard,
  rating: FsrsRatingNumber,
  now: Date = new Date(),
  desiredRetention = 0.9,
): { updatedCard: Flashcard; preview: SchedulePreview } {
  const previews = previewCardSchedule(card, now, desiredRetention);
  const chosen = previews[rating];
  const elapsedDays = computeElapsedDays(card, now);

  const updatedCard: Flashcard = {
    ...card,
    state: chosen.nextState,
    stability: chosen.stability,
    difficulty: chosen.difficulty,
    elapsedDays,
    scheduledDays: chosen.scheduledDays,
    reps: card.reps + 1,
    lapses: rating === 1 && card.state === 'review' ? card.lapses + 1 : card.lapses,
    due: chosen.due,
    lastReview: now.toISOString(),
  };

  return { updatedCard, preview: chosen };
}

export function isCardDue(card: Flashcard, now: Date = new Date()): boolean {
  if (card.state === 'new') {
    return true;
  }
  return new Date(card.due).getTime() <= now.getTime();
}

export interface ForgettingCurvePoint {
  day: number;
  label: string;
  currentRetention: number;
  afterGoodRetention: number;
  targetRetention: number;
}

export function buildForgettingCurveData(
  stability: number,
  afterGoodStability: number,
  desiredRetention = 0.9,
  maxDays = 30,
): ForgettingCurvePoint[] {
  const safeS = Math.max(stability, 0.5);
  const safeNextS = Math.max(afterGoodStability, safeS * 1.5);
  const targetPct = Math.round(desiredRetention * 100);
  const points: ForgettingCurvePoint[] = [];

  for (let day = 0; day <= maxDays; day += 1) {
    points.push({
      day,
      label: day === 0 ? '今天' : `${day}天`,
      currentRetention: roundTo(forgettingCurve(day, safeS) * 100, 1),
      afterGoodRetention: roundTo(forgettingCurve(day, safeNextS) * 100, 1),
      targetRetention: targetPct,
    });
  }
  return points;
}

export interface WorkloadForecastPoint {
  dateKey: string;
  label: string;
  dueCount: number;
}

export function buildWorkloadForecast(
  cards: Flashcard[],
  days = 14,
  now: Date = new Date(),
): WorkloadForecastPoint[] {
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();

  const buckets: WorkloadForecastPoint[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const dayDate = new Date(startOfToday + offset * MS_PER_DAY);
    const month = dayDate.getMonth() + 1;
    const date = dayDate.getDate();
    buckets.push({
      dateKey: `${dayDate.getFullYear()}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`,
      label: offset === 0 ? '今天' : `${month}/${date}`,
      dueCount: 0,
    });
  }

  for (const card of cards) {
    if (card.state === 'new') {
      buckets[0].dueCount += 1;
      continue;
    }
    const dueTime = new Date(card.due).getTime();
    const diffDays = Math.floor((dueTime - startOfToday) / MS_PER_DAY);
    if (diffDays <= 0) {
      buckets[0].dueCount += 1;
    } else if (diffDays < days) {
      buckets[diffDays].dueCount += 1;
    }
  }

  return buckets;
}
