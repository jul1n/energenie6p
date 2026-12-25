import { describe, expect, it } from 'vitest';
import { avecPartage, copieBrute, fichier, lireProgression, NOUVELLE } from './progression';

const stockage = (contenu: Record<string, unknown>) => ({
    getItem: (c: string) => (c in contenu ? (typeof contenu[c] === 'string' ? contenu[c] as string : JSON.stringify(contenu[c])) : null),
});
const carte = (id: string, plus = {}) => ({ id, question: `Q${id}`, answer: `R${id}`, interval: 0, repetition: 0, easeFactor: 2.5, ...plus });
const paquet = (id: string, cards: unknown[]) => ({ id, title: id, description: '', cardCount: cards.length, mastery: 0, tags: [], cards });
const decks = (...d: unknown[]) => ({ state: { decks: d }, version: 0 });

describe('Progression lue par la passerelle', () => {
    it('compte les paquets et garde échéances et statistiques dans le fichier', () => {
        const vue = carte('1', { interval: 15, repetition: 3, dueDate: '2030-01-01T00:00:00.000Z' });
        const p = lireProgression(stockage({
            'energenie6p-decks-v1': decks(paquet('a', [vue, carte('2')]), paquet('b', [])),
            'srs-auth-storage': { state: { user: null, guest: { stats: { currentStreak: 2, totalReviews: 7, history: { '2026-12-23': 3, '2026-12-24': 4 } } } } },
        }));
        expect(p).toMatchObject({ etat: 'presente', cartes: 2, revisees: 1, ecartes: 0 });
        const f = JSON.parse(fichier(p));
        expect(f).toMatchObject({ format: 'energenie-sauvegarde', version: 7 });
        expect(f.decks).toHaveLength(2);
        expect(f.decks[0].cards[0]).toEqual(vue);
        expect(f.stats).toMatchObject({ currentStreak: 2, totalReviews: 7, history: { '2026-12-23': 3, '2026-12-24': 4 } });
    });

    it('réunit les statistiques du compte et de l’invité', () => {
        const p = lireProgression(stockage({
            'energenie6p-decks-v1': decks(paquet('a', [carte('1')])),
            'srs-auth-storage': { state: { user: { stats: { history: { '2026-12-20': 5 } } }, guest: { stats: { history: { '2026-12-21': 2 } } } } },
        }));
        expect(p.stats.history).toEqual({ '2026-12-20': 5, '2026-12-21': 2 });
    });

    it('reconnaît un navigateur vide', () => {
        expect(lireProgression(stockage({})).etat).toBe('vide');
        expect(lireProgression(stockage({ 'srs-auth-storage': { state: { user: null, guest: null } } })).etat).toBe('vide');
    });

    it('signale un contenu illisible et en garde une copie exacte', () => {
        for (const abime of ['{"state":{"dec', 'null', '{"state":{"decks":3}}', '{"state":{"decks":[null]}}']) {
            const s = stockage({ 'energenie6p-decks-v1': abime });
            expect(lireProgression(s).etat).toBe('illisible');
            expect(JSON.parse(copieBrute(s)).contenu['energenie6p-decks-v1']).toBe(abime);
        }
    });

    it('garde ce qui est lisible et compte le reste', () => {
        const p = lireProgression(stockage({ 'energenie6p-decks-v1': decks(paquet('a', [carte('1'), null]), null), 'srs-auth-storage': '{' }));
        expect(p).toMatchObject({ etat: 'presente', cartes: 1, ecartes: 2, statsIllisibles: true });
    });

    it('transmet shareId', () => {
        expect(avecPartage(NOUVELLE, 'a b&c')).toBe('https://houss.in/pe/?shareId=a%20b%26c');
        expect(avecPartage(NOUVELLE, null)).toBe(NOUVELLE);
    });
});
