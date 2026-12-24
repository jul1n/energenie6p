import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { mergeDeck, stable } from '../core/merge';
import { safeStorage } from './safeStorage';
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
    reviewedAt?: string; // Date ISO de la dernière révision, pour fusionner deux appareils
    editedAt?: number; // Dernière modification du texte
    log?: [at: number, grade: number][]; // Journal des cartes venues d'energenie6-srs-web-lite
}

export interface Deck {
    id: string;
    title: string;
    description: string;
    cardCount: number;
    mastery: number;
    tags: string[];
    cards?: Card[]; // Optional, populated when needed or stored linearly
    editedAt?: number; // Dernière modification du titre
}

interface DeckState {
    decks: Deck[];
    owner: string | null; // Compte avec lequel ces paquets sont synchronisés
    synced: Record<string, number>; // Dernière synchronisation, par paquet
    deleted: Record<string, number>; // Suppressions faites ici : « paquet » ou « paquet/carte »
    // We could store cards separately or nested. For simplicity in this lite version, we'll store them nested or assume cards are loaded.
    // However, to keep it consistent with the previous app structure, let's keep it simple.
    // We'll add a 'cards' map or just attach them to decks if the lists are small. 
    // Given it's a "lite" app, nested cards in decks is easiest for now.

    addDeck: (deck: Deck) => void;
    addCardsToDeck: (deckId: string, cards: Card[]) => void;
    deleteDeck: (id: string) => void;
    updateDeck: (id: string, updates: Partial<Deck>) => void;
    editDeck: (id: string, title: string, edited: Card[], initial: Card[]) => void;
    mergeIn: (decks: Deck[], options?: { online?: boolean; undelete?: boolean }) => void;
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

/** Vrai si ce paquet de départ n'a jamais été touché sur cet appareil. */
const isPristine = (deck: Deck) => {
    const initial = INITIAL_DECKS.find(d => d.id === deck.id);
    return !!initial && stable(initial) === stable(deck);
};

const without = (deleted: Record<string, number>, ids: string[]) =>
    Object.fromEntries(Object.entries(deleted).filter(([key]) => !ids.includes(key.split('/')[0])));

export const useDeckStore = create<DeckState>()(
    persist(
        (set, get) => ({
            decks: INITIAL_DECKS,
            owner: null,
            synced: {},
            deleted: {},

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
                decks: state.decks.filter(d => d.id !== id),
                deleted: { ...state.deleted, [id]: Date.now() }
            })),

            updateDeck: (id, updates) => set((state) => ({
                decks: state.decks.map(d => d.id === id ? { ...d, ...updates } : d)
            })),

            // Seul le texte vient de l'éditeur : la progression et les cartes arrivées entre-temps sont gardées.
            editDeck: (id, title, edited, initial) => set((state) => {
                const now = Date.now();
                const before = new Map(initial.map(c => [c.id, c]));
                const kept = new Set(edited.map(c => c.id));
                const removed = initial.filter(c => !kept.has(c.id));
                return {
                    deleted: { ...state.deleted, ...Object.fromEntries(removed.map(c => [`${id}/${c.id}`, now])) },
                    decks: state.decks.map(d => {
                        if (d.id !== id) return d;
                        const current = new Map((d.cards || []).map(c => [c.id, c]));
                        const cards = edited.map(c => {
                            const old = before.get(c.id);
                            const base = current.get(c.id) || c;
                            if (old && old.question === c.question && old.answer === c.answer) return base;
                            return { ...base, question: c.question, answer: c.answer, editedAt: now };
                        });
                        const arrived = (d.cards || []).filter(c => !kept.has(c.id) && !before.has(c.id));
                        const all = [...cards, ...arrived];
                        return { ...d, title, cards: all, cardCount: all.length, ...(title !== d.title ? { editedAt: now } : {}) };
                    })
                };
            }),

            // Ajoute sans rien effacer. « online » : ne ramène pas ce qui a été supprimé ici.
            mergeIn: (incoming, { online = false, undelete = false } = {}) => set((state) => {
                const deleted = undelete ? without(state.deleted, incoming.map(d => d.id)) : state.deleted;
                const theirs = new Map(incoming.map(d => [d.id, d]));
                const decks = state.decks.map(d => {
                    const other = theirs.get(d.id);
                    theirs.delete(d.id);
                    if (!other) return d;
                    if (isPristine(d)) return other;
                    const keepTitle = !online || !state.synced[d.id] || (d.editedAt || 0) > state.synced[d.id];
                    return mergeDeck(d, other, deleted, keepTitle);
                });
                decks.push(...[...theirs.values()].filter(d => !deleted[d.id]));
                return { decks, deleted };
            }),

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
            storage: createJSONStorage(() => safeStorage),
        }
    )
);
