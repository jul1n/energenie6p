// @vitest-environment jsdom
import '../testStorage';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Petite base en mémoire, avec les seules opérations employées par l'application. */
const db = vi.hoisted(() => ({
    decks: [] as any[],
    profiles: [] as any[],
    session: null as any,
    fail: null as null | string,
    beforeWrite: null as null | (() => void),
    writes: 0,
}));

vi.mock('../lib/supabase', () => {
    const from = (name: 'decks' | 'profiles') => {
        const filters: ((r: any) => boolean)[] = [];
        let action: 'read' | 'update' | 'insert' = 'read';
        let payload: any;
        let single = false;
        const run = () => {
            if (db.fail) return { data: null, error: { message: db.fail } };
            if (action !== 'read' && name === 'decks') {
                const hook = db.beforeWrite;
                db.beforeWrite = null;
                hook?.();
                db.writes++;
            }
            if (action === 'insert') {
                if (db[name].some(r => r.id === payload.id && r.user_id === payload.user_id)) return { data: null, error: { code: '23505', message: 'existe' } };
                db[name].push(structuredClone(payload));
                return { data: [payload], error: null };
            }
            const rows = db[name].filter(r => filters.every(f => f(r)));
            if (action === 'update') rows.forEach(r => Object.assign(r, structuredClone(payload)));
            return { data: single ? structuredClone(rows[0] ?? null) : structuredClone(rows), error: null };
        };
        const q: any = {
            select: () => q,
            eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return q; },
            is: (k: string) => { filters.push(r => r[k] == null); return q; },
            update: (p: any) => { action = 'update'; payload = p; return q; },
            insert: (p: any) => { action = 'insert'; payload = p; return q; },
            maybeSingle: () => { single = true; return q; },
            single: () => { single = true; return q; },
            then: (ok: any, ko: any) => Promise.resolve().then(run).then(ok, ko),
        };
        return q;
    };
    return {
        isSupabaseConfigured: true, supabaseUrl: 'http://base.test', supabaseAnonKey: 'x',
        supabase: {
            from,
            auth: {
                getSession: async () => ({ data: { session: db.session } }),
                signOut: async () => ({ error: null }),
                startAutoRefresh: async () => { }, stopAutoRefresh: async () => { },
            },
        },
    };
});

import { importBackup } from '../services/backupService';
import { buildBackup } from '../core/backup';
import { useAuthStore } from './useAuthStore';
import { useCloudStore } from './useCloudStore';
import { useDeckStore, type Card, type Deck } from './useDeckStore';
import { useOnlineStore } from './useOnlineStore';

const card = (id: string, extra: Partial<Card> = {}): Card =>
    ({ id, question: `Q ${id}`, answer: `R ${id}`, interval: 0, repetition: 0, easeFactor: 2.5, ...extra });
const deck = (id: string, cards: Card[]): Deck =>
    ({ id, title: id, description: '', cardCount: cards.length, mastery: 0, tags: [], cards });
const learned = (id: string, day: string, interval = 6) =>
    card(id, { interval, repetition: 2, reviewedAt: `${day}T10:00:00.000Z`, dueDate: new Date(Date.parse(`${day}T10:00:00.000Z`) + interval * 86400000).toISOString() });
const row = (d: Deck, at = '2026-12-01T00:00:00Z') =>
    ({ id: d.id, user_id: 'u1', title: d.title, description: '', tags: [], content: d.cards, updated_at: at });
const localCard = (deckId: string, id: string) => useDeckStore.getState().decks.find(d => d.id === deckId)?.cards?.find(c => c.id === id);

beforeEach(() => {
    localStorage.clear();
    Object.assign(db, { decks: [], profiles: [{ id: 'u1', stats: {} }], session: { user: { id: 'u1' } }, fail: null, beforeWrite: null, writes: 0 });
    useDeckStore.setState({ decks: useDeckStore.getInitialState().decks, owner: null, synced: {}, deleted: {} });
    useAuthStore.setState({ user: { id: 'u1', username: 'Test' }, guest: null });
    useOnlineStore.setState({ status: 'available' });
    useCloudStore.setState({ isSyncing: false, error: null, copyDate: null });
    vi.stubGlobal('alert', vi.fn());
    vi.stubGlobal('confirm', vi.fn(() => true));
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
    vi.spyOn(console, 'error').mockImplementation(() => { });
});

const upload = () => useCloudStore.getState().uploadData(true);
const restore = () => useCloudStore.getState().downloadData();

describe('Envoi automatique', () => {
    it("n'écrase pas une révision plus récente faite sur un autre appareil", async () => {
        db.decks = [row(deck('d', [learned('c1', '2026-12-20', 15), learned('c2', '2026-12-01')]))];
        useDeckStore.setState({ decks: [deck('d', [learned('c1', '2026-12-10'), learned('c2', '2026-12-15', 9)])] });
        expect(await upload()).toBe(true);
        for (const cards of [db.decks[0].content, useDeckStore.getState().decks[0].cards!]) {
            expect(cards.map((c: Card) => c.interval)).toEqual([15, 9]);
        }
    });

    it('sur un nouvel appareil, les paquets de départ prennent la progression en ligne', async () => {
        const starter = useDeckStore.getInitialState().decks[0];
        const online = { ...starter, title: 'Renommé', cards: starter.cards!.map(c => ({ ...c, ...learned(c.id, '2026-12-20'), question: c.question, answer: c.answer })) };
        db.decks = [row(online)];
        expect(await upload()).toBe(true);
        expect(useDeckStore.getState().decks[0]).toMatchObject({ title: 'Renommé', cards: [{ interval: 6 }, {}, {}, {}, {}, {}, {}, {}, {}, {}] });
        expect(db.decks.find(r => r.id === starter.id).content[0].interval).toBe(6);
    });

    it("recommence si un autre appareil écrit pendant l'envoi", async () => {
        db.decks = [row(deck('d', [learned('c1', '2026-12-01')]))];
        useDeckStore.setState({ decks: [deck('d', [learned('c1', '2026-12-02'), card('c2')])] });
        db.beforeWrite = () => { db.decks[0] = row(deck('d', [learned('c1', '2026-12-20', 30)]), '2026-12-20T00:00:00Z'); };
        expect(await upload()).toBe(true);
        expect(db.decks[0].content.map((c: Card) => [c.id, c.interval])).toEqual([['c1', 30], ['c2', 0]]);
    });

    it("n'écrit rien quand tout est déjà en ligne", async () => {
        useDeckStore.setState({ decks: [deck('d', [learned('c1', '2026-12-10')])] });
        await upload();
        const writes = db.writes;
        await upload();
        expect(db.writes).toBe(writes);
    });

    it('ne ramène pas un paquet supprimé ici, sans l\'effacer en ligne', async () => {
        db.decks = [row(deck('d', [card('c1')]))];
        useDeckStore.setState({ decks: [deck('d', [card('c1')])] });
        useDeckStore.getState().deleteDeck('d');
        await upload();
        expect(useDeckStore.getState().decks).toEqual([]);
        expect(db.decks).toHaveLength(1);
    });

    it("n'envoie pas les paquets d'une personne dans le compte d'une autre", async () => {
        useDeckStore.setState({ decks: [deck('d', [card('c1')])], owner: 'autre' });
        expect(await upload()).toBe(false);
        expect(db.decks).toEqual([]);
    });

    it('garde les statistiques les plus avancées', async () => {
        db.profiles = [{ id: 'u1', stats: { xp: 500, totalReviews: 50, history: { '2026-12-20': 50 } } }];
        useAuthStore.setState({ user: { id: 'u1', username: 'Test', stats: { currentStreak: 1, lastStudyDate: '2026-12-21', totalReviews: 2, score: 20, xp: 20, level: 1, history: { '2026-12-21': 2 } } } });
        await upload();
        expect(db.profiles[0].stats).toMatchObject({ xp: 500, currentStreak: 2, history: { '2026-12-20': 50, '2026-12-21': 2 } });
    });

    it('en erreur, sans session ou service absent, ne change rien', async () => {
        const decks = [deck('d', [learned('c1', '2026-12-10')])];
        useDeckStore.setState({ decks });
        db.fail = 'panne';
        expect(await upload()).toBe(false);
        db.fail = null;
        db.session = null;
        expect(await upload()).toBe(false);
        useOnlineStore.setState({ status: 'unavailable' });
        expect(await upload()).toBe(false);
        expect(useDeckStore.getState().decks).toBe(decks);
        expect(db.decks).toEqual([]);
    });
});

describe('Restaurer', () => {
    const decks = [deck('local', [learned('c1', '2026-12-10')])];
    beforeEach(() => useDeckStore.setState({ decks }));

    it.each([
        ['vide', () => { }],
        ['sans aucune carte', () => { db.decks = [row(deck('d', []))]; }],
        ['en erreur', () => { db.fail = 'panne'; }],
        ['sans session', () => { db.decks = [row(deck('d', [card('c1')]))]; db.session = null; }],
        ['illisible', () => { db.decks = [{ ...row(deck('d', [])), content: 'abc' }]; }],
    ])('refuse une réponse %s', async (_, prepare) => {
        prepare();
        await restore();
        expect(useDeckStore.getState().decks).toBe(decks);
        expect(alert).not.toHaveBeenCalledWith(expect.stringContaining('restaurées'));
    });

    it('ne fait rien si la personne refuse', async () => {
        db.decks = [row(deck('d', [card('c1')]))];
        vi.mocked(confirm).mockReturnValue(false);
        await restore();
        expect(useDeckStore.getState().decks).toBe(decks);
    });

    it('garde une copie locale, même après deux restaurations', async () => {
        db.decks = [row(deck('d', [card('c1')]))];
        await restore();
        expect(useDeckStore.getState().decks.map(d => d.id)).toEqual(['d']);
        await restore();
        expect(useCloudStore.getState().copyDate).toBeTruthy();
        useCloudStore.getState().undoRestore();
        expect(localCard('local', 'c1')).toMatchObject({ interval: 6 });
        expect(localCard('d', 'c1')).toBeTruthy();
    });
});

describe('Compte sans service en ligne', () => {
    it('la déconnexion garde la série en mode invité, puis la rend au compte', async () => {
        const stats = { currentStreak: 4, lastStudyDate: '2026-12-23', totalReviews: 40, score: 400, xp: 400, level: 5, history: { '2026-12-23': 40 } };
        useAuthStore.setState({ user: { id: 'u1', username: 'Test', stats } });
        await useAuthStore.getState().logout();
        await useAuthStore.getState().loginAsGuest();
        expect(useAuthStore.getState().user).toMatchObject({ isGuest: true, stats: { currentStreak: 4, xp: 400 } });
        await useAuthStore.getState().logout();
        await useAuthStore.getState().checkSession();
        expect(useAuthStore.getState().user).toMatchObject({ id: 'u1', stats: { currentStreak: 4, xp: 400 } });
    });
});

describe('Modifier un paquet', () => {
    it('garde une révision et une carte arrivées pendant la modification', () => {
        const initial = [card('c1'), card('c2')];
        useDeckStore.setState({ decks: [deck('d', [learned('c1', '2026-12-20'), card('c2'), card('c3')])] });
        useDeckStore.getState().editDeck('d', 'Nouveau', [{ ...initial[0], question: 'Mieux' }], initial);
        const d = useDeckStore.getState().decks[0];
        expect(d).toMatchObject({ title: 'Nouveau', cardCount: 2, cards: [{ id: 'c1', question: 'Mieux', interval: 6 }, { id: 'c3' }] });
        expect(Object.keys(useDeckStore.getState().deleted)).toEqual(['d/c2']);
    });
});

describe('Import de la sauvegarde', () => {
    it('complète sans effacer, et deux imports ne doublent rien', () => {
        const stats = { currentStreak: 3, lastStudyDate: '2026-12-23', totalReviews: 9, xp: 90, history: { '2026-12-23': 9 } };
        const content = buildBackup([deck('d', [learned('c1', '2026-12-20', 15)]), deck('e', [card('x')])], stats);
        useDeckStore.setState({ decks: [deck('d', [learned('c1', '2026-12-10'), card('ici')]), deck('f', [card('y')])] });
        useDeckStore.getState().deleteDeck('e');
        importBackup(content);
        importBackup(content);
        expect(useDeckStore.getState().decks.map(d => [d.id, d.cardCount])).toEqual([['d', 2], ['f', 1], ['e', 1]]);
        expect(localCard('d', 'c1')!.interval).toBe(15);
        expect(useAuthStore.getState().user!.stats).toMatchObject({ currentStreak: 3, totalReviews: 9 });
    });

    it("annule tout si le navigateur manque de place", () => {
        const { decks } = useDeckStore.getState();
        const spy = vi.spyOn(Object.getPrototypeOf(localStorage), 'setItem').mockImplementation(() => { throw new Error('quota'); });
        expect(() => importBackup(buildBackup([deck('gros', [card('c')])], {}))).toThrow('trop volumineuse');
        spy.mockRestore();
        expect(useDeckStore.getState().decks).toBe(decks);
    });
});
