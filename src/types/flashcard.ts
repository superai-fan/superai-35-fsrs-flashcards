export type CardType = 'qa' | 'cloze';

export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export type FsrsRatingNumber = 1 | 2 | 3 | 4;

export type FsrsRatingName = 'Again' | 'Hard' | 'Good' | 'Easy';

export interface FsrsMemoryState {
  stability: number;
  difficulty: number;
}

export interface Flashcard {
  id: string;
  deckId: string;
  type: CardType;
  front: string;
  back: string;
  tags: string[];
  state: CardState;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  due: string; // ISO timestamp
  lastReview: string | null;
  createdAt: string;
}

export interface Deck {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface ReviewLogEntry {
  id: string;
  cardId: string;
  deckId: string;
  rating: FsrsRatingNumber;
  stateBefore: CardState;
  stabilityAfter: number;
  difficultyAfter: number;
  scheduledDays: number;
  reviewedAt: string;
}

export interface CardDraft {
  id: string;
  type: CardType;
  front: string;
  back: string;
  tags: string[];
  selected: boolean;
}

export interface AppSettings {
  desiredRetention: number; // 0.80 - 0.97
  dailyNewLimit: number;
  localServiceUrl: string;
  modelEndpointUrl: string;
  modelApiKey: string;
  modelName: string;
}

export type ActiveTab = 'review' | 'generate' | 'library' | 'analytics';
