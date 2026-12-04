import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEMO_DECKS, DEMO_CARDS } from '../data/demo';

export interface Card {
    id: string;
    question: string;
    answer: string;
    tag?: string;
    interval: number;
    repetition: number;
    easeFactor: number;
    dueDate?: string | null; // ISO Date string
    distractors?: string[]; // [NEW] Persisted distractors
}

export interface Deck {
    id: string;
    title: string;
    description: string;
    cardCount: number;
    mastery: number;
    tags: string[];
    cards?: Card[]; // Optional, populated when needed or stored linearly
}

interface DeckState {
    decks: Deck[];
    // We could store cards separately or nested. For simplicity in this lite version, we'll store them nested or assume cards are loaded.
    // However, to keep it consistent with the previous app structure, let's keep it simple.
    // We'll add a 'cards' map or just attach them to decks if the lists are small. 
    // Given it's a "lite" app, nested cards in decks is easiest for now.

    addDeck: (deck: Deck) => void;
    addCardsToDeck: (deckId: string, cards: Card[]) => void;
    deleteDeck: (id: string) => void;
    updateDeck: (id: string, updates: Partial<Deck>) => void;
    addCard: (deckId: string, card: Card) => void;
    updateCard: (deckId: string, card: Card) => void;
    deleteCard: (deckId: string, cardId: string) => void;
    mergeDecks: (sourceDeckId: string, targetDeckId: string) => void; // [NEW]
    getDeck: (id: string) => Deck | undefined;
}

// Helper to initialize demo data with cards attached
import { CAPITALS_DECK } from '../data/capitals';

const INITIAL_DECKS = [...DEMO_DECKS, CAPITALS_DECK].map(d => ({
    ...d,
    // Attach cards belonging to this deck based on ID prefix or logic
    cards: d.cards || DEMO_CARDS.filter(c => {
        if (d.id === 'deck-michoko') return c.id.startsWith('mi-');
        return false;
    })
}));

export const useDeckStore = create<DeckState>()(
    persist(
        (set, get) => ({
            decks: INITIAL_DECKS,

            addDeck: (newDeck) => set((state) => ({
                decks: [...state.decks, newDeck]
            })),

            addCardsToDeck: (deckId, newCards) => set((state) => ({
                decks: state.decks.map(deck =>
                    deck.id === deckId
                        ? { ...deck, cards: [...(deck.cards || []), ...newCards], cardCount: (deck.cardCount || 0) + newCards.length }
                        : deck
                )
            })),

            deleteDeck: (id) => set((state) => ({
                decks: state.decks.filter(d => d.id !== id)
            })),

            updateDeck: (id, updates) => set((state) => ({
                decks: state.decks.map(d => d.id === id ? { ...d, ...updates } : d)
            })),

            addCard: (deckId, card) => set((state) => ({
                decks: state.decks.map(d =>
                    d.id === deckId
                        ? { ...d, cards: [...(d.cards || []), card], cardCount: (d.cardCount || 0) + 1 }
                        : d
                )
            })),

            updateCard: (deckId, updatedCard) => set((state) => ({
                decks: state.decks.map(d =>
                    d.id === deckId
                        ? { ...d, cards: d.cards?.map(c => c.id === updatedCard.id ? updatedCard : c) }
                        : d
                )
            })),

            deleteCard: (deckId, cardId) => set((state) => ({
                decks: state.decks.map(d =>
                    d.id === deckId
                        ? { ...d, cards: d.cards?.filter(c => c.id !== cardId), cardCount: Math.max(0, (d.cardCount || 1) - 1) }
                        : d
                )
            })),

            mergeDecks: (sourceDeckId, targetDeckId) => set((state) => {
                const sourceDeck = state.decks.find(d => d.id === sourceDeckId);
                const targetDeck = state.decks.find(d => d.id === targetDeckId);

                if (!sourceDeck || !targetDeck) return {};

                const movedCards = sourceDeck.cards || [];
                // Update target deck with new cards and new count
                const updatedTargetDeck = {
                    ...targetDeck,
                    cards: [...(targetDeck.cards || []), ...movedCards],
                    cardCount: (targetDeck.cardCount || 0) + (sourceDeck.cardCount || 0)
                };

                return {
                    decks: state.decks
                        .map(d => d.id === targetDeckId ? updatedTargetDeck : d) // Update target
                        .filter(d => d.id !== sourceDeckId) // Remove source
                };
            }),

            getDeck: (id) => get().decks.find(d => d.id === id)
        }),
        {
            name: 'energenie6p-decks-v1', // v5: Reset to load Capitals deck
            storage: createJSONStorage(() => localStorage),
        }
    )
);
