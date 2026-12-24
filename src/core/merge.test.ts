import { describe, expect, it } from 'vitest';
import type { Card } from '../store/useDeckStore';
import { mergeCard, mergeDeck, reviewTime } from './merge';
import { mergeStats, normalizeStats } from './stats';

const card = (extra: Partial<Card> = {}): Card =>
    ({ id: 'c1', question: 'Q', answer: 'R', interval: 0, repetition: 0, easeFactor: 2.5, ...extra });
const deck = (cards: Card[]) => ({ id: 'd', title: 'T', description: '', cardCount: cards.length, mastery: 0, tags: [], cards });

describe('Fusion des cartes', () => {
    it("déduit la date de révision d'une ancienne carte", () => {
        expect(reviewTime(card())).toBe(0);
        expect(reviewTime(card({ interval: 6, dueDate: '2026-12-20T10:00:00.000Z' }))).toBe(Date.parse('2026-12-14T10:00:00.000Z'));
    });

    it('garde la révision la plus récente, dans les deux sens', () => {
        const old = card({ interval: 15, repetition: 3, dueDate: '2026-12-16T10:00:00.000Z' });
        const recent = card({ interval: 1, repetition: 0, reviewedAt: '2026-12-10T10:00:00.000Z', dueDate: '2026-12-11T10:00:00.000Z' });
        expect(mergeCard(old, recent)).toMatchObject({ interval: 1, repetition: 0, dueDate: recent.dueDate });
        expect(mergeCard(recent, old)).toMatchObject({ interval: 1, repetition: 0, dueDate: recent.dueDate });
    });

    it('garde le texte modifié en dernier, sans toucher à la progression', () => {
        const edited = card({ question: 'Corrigée', editedAt: 2 });
        const learned = card({ interval: 6, repetition: 2, dueDate: '2026-12-20T10:00:00.000Z' });
        expect(mergeCard(learned, edited)).toMatchObject({ question: 'Corrigée', interval: 6, repetition: 2 });
    });

    it("ajoute les cartes manquantes, sauf celles supprimées ici", () => {
        const other = deck([card(), card({ id: 'c2' }), card({ id: 'c3' })]);
        const merged = mergeDeck(deck([card()]), other, { 'd/c3': 1 });
        expect(merged.cards!.map(c => c.id)).toEqual(['c1', 'c2']);
        expect(merged.cardCount).toBe(2);
    });
});

describe('Fusion des statistiques', () => {
    it('est sans effet la deuxième fois et relie la série', () => {
        const saved = { currentStreak: 2, lastStudyDate: '2026-12-23', totalReviews: 7, xp: 70, level: 2, score: 70, history: { '2026-12-22': 3, '2026-12-23': 4 } };
        const here = { currentStreak: 1, lastStudyDate: '2026-12-24', totalReviews: 1, xp: 10, level: 1, score: 10, history: { '2026-12-24': 1 } };
        const once = mergeStats(here, saved);
        expect(once).toMatchObject({ currentStreak: 3, lastStudyDate: '2026-12-24', totalReviews: 8, xp: 70, level: 2 });
        expect(mergeStats(once, saved)).toEqual(once);
    });

    it('lit les compteurs par appareil de la version lite', () => {
        expect(normalizeStats({ devices: { a: { '2026-12-23': [4, 2] }, b: { '2026-12-23': [1, 0] } } }))
            .toMatchObject({ history: { '2026-12-23': 5 }, totalReviews: 5, lastStudyDate: '2026-12-23' });
    });

    it('supporte un contenu abîmé', () => {
        expect(normalizeStats('x')).toMatchObject({ currentStreak: 0, level: 1 });
        expect(normalizeStats({ history: { hier: 3, '2026-12-23': 'x' } }).totalReviews).toBe(0);
    });
});
