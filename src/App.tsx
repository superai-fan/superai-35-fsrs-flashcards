import React, { useEffect, useMemo, useState } from 'react';
import type {
  ActiveTab,
  AppSettings,
  CardDraft,
  CardType,
  Deck,
  Flashcard,
  FsrsRatingNumber,
  ReviewLogEntry,
} from './types/flashcard';
import { applyCardReview } from './lib/fsrs5';
import { createSampleDecksAndCards } from './lib/sampleDecks';
import { Sidebar } from './components/Sidebar';
import { EmptyState } from './components/EmptyState';
import { ReviewStage } from './components/ReviewStage';
import { NoteGenerator } from './components/NoteGenerator';
import { AnalyticsView } from './components/AnalyticsView';
import { CardLibrary } from './components/CardLibrary';
import { DeckModal } from './components/DeckModal';
import { CardModal } from './components/CardModal';
import { SettingsModal } from './components/SettingsModal';

const STORAGE_KEY_DECKS = 'superai35_decks_v1';
const STORAGE_KEY_CARDS = 'superai35_cards_v1';
const STORAGE_KEY_LOGS = 'superai35_logs_v1';
const STORAGE_KEY_PREFS = 'superai35_prefs_v1';

const DEFAULT_SETTINGS: AppSettings = {
  desiredRetention: 0.9,
  dailyNewLimit: 20,
  localServiceUrl: '',
  modelEndpointUrl: '',
  modelApiKey: '',
  modelName: '',
};

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const App: React.FC = () => {
  const [decks, setDecks] = useState<Deck[]>(() =>
    loadJsonStorage<Deck[]>(STORAGE_KEY_DECKS, []),
  );
  const [cards, setCards] = useState<Flashcard[]>(() =>
    loadJsonStorage<Flashcard[]>(STORAGE_KEY_CARDS, []),
  );
  const [reviewLogs, setReviewLogs] = useState<ReviewLogEntry[]>(() =>
    loadJsonStorage<ReviewLogEntry[]>(STORAGE_KEY_LOGS, []),
  );
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = loadJsonStorage<Partial<AppSettings>>(STORAGE_KEY_PREFS, {});
    return {
      desiredRetention:
        typeof saved.desiredRetention === 'number'
          ? saved.desiredRetention
          : DEFAULT_SETTINGS.desiredRetention,
      dailyNewLimit:
        typeof saved.dailyNewLimit === 'number'
          ? saved.dailyNewLimit
          : DEFAULT_SETTINGS.dailyNewLimit,
      // Always initialize credentials safely to empty strings
      localServiceUrl: '',
      modelEndpointUrl: '',
      modelApiKey: '',
      modelName: '',
    };
  });

  const [activeDeckId, setActiveDeckId] = useState<string | null>(
    () => decks[0]?.id ?? null,
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('review');

  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  // Sync non-sensitive study data to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_DECKS, JSON.stringify(decks));
    } catch {
      // Ignore storage quota errors
    }
  }, [decks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_CARDS, JSON.stringify(cards));
    } catch {
      // Ignore storage quota errors
    }
  }, [cards]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(reviewLogs));
    } catch {
      // Ignore storage quota errors
    }
  }, [reviewLogs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY_PREFS,
        JSON.stringify({
          desiredRetention: settings.desiredRetention,
          dailyNewLimit: settings.dailyNewLimit,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [settings.desiredRetention, settings.dailyNewLimit]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [decks, activeDeckId],
  );

  const activeDeckCards = useMemo(() => {
    if (!activeDeck) return [];
    return cards.filter((c) => c.deckId === activeDeck.id);
  }, [cards, activeDeck]);

  const todayReviewedCount = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    return reviewLogs.filter((l) => l.reviewedAt.startsWith(todayPrefix)).length;
  }, [reviewLogs]);

  const handleCreateDeck = (name: string, description: string) => {
    const id = `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newDeck: Deck = {
      id,
      name,
      description,
      createdAt: new Date().toISOString(),
    };
    setDecks((prev) => [...prev, newDeck]);
    setActiveDeckId(id);
    setActiveTab('review');
  };

  const handleDeleteDeck = (deckId: string) => {
    setDecks((prev) => {
      const next = prev.filter((d) => d.id !== deckId);
      if (activeDeckId === deckId) {
        setActiveDeckId(next[0]?.id ?? null);
      }
      return next;
    });
    setCards((prev) => prev.filter((c) => c.deckId !== deckId));
  };

  const handleLoadSampleDecks = () => {
    const sample = createSampleDecksAndCards(new Date());
    setDecks((prev) => {
      const existingIds = new Set(prev.map((d) => d.id));
      const added = sample.decks.filter((d) => !existingIds.has(d.id));
      return [...prev, ...added];
    });
    setCards((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const added = sample.cards.filter((c) => !existingIds.has(c.id));
      return [...prev, ...added];
    });
    setActiveDeckId(sample.decks[0].id);
    setActiveTab('review');
  };

  const handleRateCard = (cardId: string, rating: FsrsRatingNumber) => {
    const now = new Date();
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        const { updatedCard, preview } = applyCardReview(
          card,
          rating,
          now,
          settings.desiredRetention,
        );
        const logEntry: ReviewLogEntry = {
          id: `log-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
          cardId: card.id,
          deckId: card.deckId,
          rating,
          stateBefore: card.state,
          stabilityAfter: preview.stability,
          difficultyAfter: preview.difficulty,
          scheduledDays: preview.scheduledDays,
          reviewedAt: now.toISOString(),
        };
        setReviewLogs((logs) => [logEntry, ...logs]);
        return updatedCard;
      }),
    );
  };

  const handleSaveCard = (payload: {
    id?: string;
    deckId: string;
    type: CardType;
    front: string;
    back: string;
    tags: string[];
  }) => {
    const nowIso = new Date().toISOString();
    if (payload.id) {
      setCards((prev) =>
        prev.map((c) =>
          c.id === payload.id
            ? {
                ...c,
                deckId: payload.deckId,
                type: payload.type,
                front: payload.front,
                back: payload.back,
                tags: payload.tags,
              }
            : c,
        ),
      );
    } else {
      const newCard: Flashcard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        deckId: payload.deckId,
        type: payload.type,
        front: payload.front,
        back: payload.back,
        tags: payload.tags,
        state: 'new',
        stability: 0,
        difficulty: 0,
        elapsedDays: 0,
        scheduledDays: 0,
        reps: 0,
        lapses: 0,
        due: nowIso,
        lastReview: null,
        createdAt: nowIso,
      };
      setCards((prev) => [...prev, newCard]);
    }
  };

  const handleDeleteCard = (cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
  };

  const handleImportDrafts = (
    drafts: CardDraft[],
    targetDeckId: string | null,
    newDeckName?: string,
  ) => {
    const nowIso = new Date().toISOString();
    let finalDeckId = targetDeckId;

    if (!finalDeckId) {
      finalDeckId = `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const createdDeck: Deck = {
        id: finalDeckId,
        name: newDeckName || '新建笔记牌组',
        description: '由文本一键制卡自动生成',
        createdAt: nowIso,
      };
      setDecks((prev) => [...prev, createdDeck]);
    }

    const deckIdForCards = finalDeckId;
    const newCards: Flashcard[] = drafts.map((draft, idx) => ({
      id: `card-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      deckId: deckIdForCards,
      type: draft.type,
      front: draft.front,
      back: draft.back,
      tags: draft.tags,
      state: 'new',
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      due: nowIso,
      lastReview: null,
      createdAt: nowIso,
    }));

    setCards((prev) => [...prev, ...newCards]);
    setActiveDeckId(deckIdForCards);
  };

  const handleImportBackupJson = (
    rawJson: string,
  ): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(rawJson) as {
        decks?: Deck[];
        cards?: Flashcard[];
      };
      if (!Array.isArray(parsed.decks) || !Array.isArray(parsed.cards)) {
        return { ok: false, message: '备份文件格式不正确，缺少牌组或卡片数据。' };
      }
      setDecks((prev) => {
        const existing = new Set(prev.map((d) => d.id));
        return [...prev, ...parsed.decks!.filter((d) => !existing.has(d.id))];
      });
      setCards((prev) => {
        const existing = new Set(prev.map((c) => c.id));
        return [...prev, ...parsed.cards!.filter((c) => !existing.has(c.id))];
      });
      if (!activeDeckId && parsed.decks.length > 0) {
        setActiveDeckId(parsed.decks[0].id);
      }
      return {
        ok: true,
        message: `已成功导入 ${parsed.decks.length} 个牌组与 ${parsed.cards.length} 张闪卡。`,
      };
    } catch {
      return { ok: false, message: '无法解析备份文件，请确认选择的是有效的 JSON 文件。' };
    }
  };

  const openNewCardModal = () => {
    if (decks.length === 0) {
      setDeckModalOpen(true);
      return;
    }
    setEditingCard(null);
    setCardModalOpen(true);
  };

  const openEditCardModal = (card: Flashcard) => {
    setEditingCard(card);
    setCardModalOpen(true);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white text-[#0F172A]">
      <Sidebar
        decks={decks}
        cards={cards}
        activeDeckId={activeDeck?.id ?? null}
        activeTab={activeTab}
        desiredRetention={settings.desiredRetention}
        onSelectDeck={(deckId) => {
          setActiveDeckId(deckId);
          setActiveTab('review');
        }}
        onSelectTab={setActiveTab}
        onOpenNewDeck={() => setDeckModalOpen(true)}
        onDeleteDeck={handleDeleteDeck}
        onChangeRetention={(val) =>
          setSettings((prev) => ({ ...prev, desiredRetention: val }))
        }
        onOpenSettings={() => setSettingsModalOpen(true)}
        onLoadSamples={handleLoadSampleDecks}
      />

      <main className="min-w-0 flex-1 overflow-hidden bg-white">
        {activeTab === 'generate' ? (
          <NoteGenerator
            decks={decks}
            activeDeckId={activeDeck?.id ?? null}
            localServiceUrl={settings.localServiceUrl}
            onImportDrafts={handleImportDrafts}
          />
        ) : activeTab === 'library' ? (
          <CardLibrary
            decks={decks}
            cards={cards}
            activeDeckId={activeDeck?.id ?? null}
            onAddCard={openNewCardModal}
            onEditCard={openEditCardModal}
            onDeleteCard={handleDeleteCard}
            onImportBackupJson={handleImportBackupJson}
          />
        ) : activeTab === 'analytics' ? (
          <AnalyticsView
            decks={decks}
            cards={cards}
            reviewLogs={reviewLogs}
            activeDeckId={activeDeck?.id ?? null}
            desiredRetention={settings.desiredRetention}
          />
        ) : !activeDeck ? (
          <EmptyState
            onCreateDeck={() => setDeckModalOpen(true)}
            onGoGenerate={() => setActiveTab('generate')}
            onLoadSamples={handleLoadSampleDecks}
          />
        ) : (
          <ReviewStage
            deck={activeDeck}
            deckCards={activeDeckCards}
            desiredRetention={settings.desiredRetention}
            todayReviewedCount={todayReviewedCount}
            onRateCard={handleRateCard}
            onAddCard={openNewCardModal}
            onEditCard={openEditCardModal}
            onGoGenerate={() => setActiveTab('generate')}
          />
        )}
      </main>

      <DeckModal
        open={deckModalOpen}
        onClose={() => setDeckModalOpen(false)}
        onSubmit={handleCreateDeck}
      />

      <CardModal
        open={cardModalOpen}
        decks={decks}
        defaultDeckId={activeDeck?.id ?? null}
        editingCard={editingCard}
        onClose={() => setCardModalOpen(false)}
        onSave={handleSaveCard}
      />

      <SettingsModal
        open={settingsModalOpen}
        settings={settings}
        onClose={() => setSettingsModalOpen(false)}
        onSave={setSettings}
      />
    </div>
  );
};

export default App;
