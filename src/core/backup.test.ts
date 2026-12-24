import { describe, expect, it } from 'vitest';
import { buildBackup, readBackup, withoutProgress } from './backup';
import { parseCsv } from './csv';

const deck = {
    id: 'd1', title: 'Cours', description: '', cardCount: 1, mastery: 0, tags: ['a'],
    cards: [{ id: 'c1', question: 'Q', answer: 'R', interval: 15, repetition: 3, easeFactor: 2.6, dueDate: '2027-01-05T08:00:00.000Z', reviewedAt: '2026-12-21T08:00:00.000Z' }]
};
const stats = { currentStreak: 3, lastStudyDate: '2026-12-23', totalReviews: 9, score: 90, xp: 90, level: 2, history: { '2026-12-23': 9 } };

describe('Sauvegarde complète', () => {
    it('garde cartes, dates et série', () => {
        const content = buildBackup([deck], stats);
        expect(JSON.parse(content)).toMatchObject({ format: 'energenie-sauvegarde', version: 7, decks: [deck], stats });
        const back = readBackup(content);
        expect(back.decks).toEqual([deck]);
        expect(back.stats).toMatchObject(stats);
    });

    it('refuse un autre fichier ou un fichier abîmé', () => {
        expect(() => readBackup('{')).toThrow('abîmé');
        expect(() => readBackup(JSON.stringify(deck))).toThrow('pas une sauvegarde complète');
        expect(() => readBackup(JSON.stringify({ format: 'energenie-sauvegarde', decks: [{ x: 1 }] }))).toThrow('Aucun paquet lisible');
    });

    it('remet en forme les cartes incomplètes', () => {
        const { decks } = readBackup(JSON.stringify({ format: 'energenie-sauvegarde', decks: [{ id: 'd', cards: [{ question: 'Q', answer: 'R', dueDate: 'x', interval: -1 }, null] }] }));
        expect(decks[0]).toMatchObject({ title: 'Sans titre', cardCount: 1, cards: [{ id: 'd-c0', interval: 0, easeFactor: 2.5 }] });
        expect(decks[0].cards![0].dueDate).toBeUndefined();
    });

    it("ajoute les jours révisés ici aux compteurs de la version lite", () => {
        const { stats: out } = JSON.parse(buildBackup([], { devices: { tel: { '2026-12-22': [5, 1] } }, history: { '2026-12-22': 5, '2026-12-23': 2 } }));
        expect(out.devices).toEqual({ tel: { '2026-12-22': [5, 1] }, energenie6p: { '2026-12-23': [2, 0] } });
    });

    it("retire la progression de l'auteur avant un partage", () => {
        const card = withoutProgress(deck).cards![0];
        expect(card).toMatchObject({ question: 'Q', interval: 0, repetition: 0, easeFactor: 2.5 });
        expect(card).not.toHaveProperty('dueDate');
        expect(card).not.toHaveProperty('reviewedAt');
    });
});

describe('Import CSV', () => {
    it("relit le format exporté par l'application", () => {
        expect(parseCsv('"Dire ""oui"" ; ou non ?";"Deux\nlignes"\n"Q2";"R2"')).toEqual([
            { question: 'Dire "oui" ; ou non ?', answer: 'Deux\nlignes' },
            { question: 'Q2', answer: 'R2' }
        ]);
    });
    it('accepte la virgule, la tabulation et une ligne de titres', () => {
        expect(parseCsv('question,réponse\r\nA,B\r\n')).toEqual([{ question: 'A', answer: 'B' }]);
        expect(parseCsv('A\tB')).toEqual([{ question: 'A', answer: 'B' }]);
    });
});
