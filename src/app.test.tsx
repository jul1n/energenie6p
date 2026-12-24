// @vitest-environment jsdom
import './testStorage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('./services/pdf-service', () => ({ extractTextFromPdf: vi.fn() }));
vi.mock('./services/ankiImportService', () => ({ AnkiImportService: {} }));

/** Contenu écrit par la version précédente du site. */
const OLD = {
    decks: JSON.stringify({ state: { decks: [{ id: 'mien', title: 'Mon paquet', description: '', cardCount: 2, mastery: 0, tags: [], cards: [
        { id: 'c1', question: 'Q1', answer: 'R1', interval: 15, repetition: 3, easeFactor: 2.6, dueDate: '2030-01-01T00:00:00.000Z' },
        { id: 'c2', question: 'Q2', answer: 'R2', interval: 60, repetition: 5, easeFactor: 2.5, dueDate: '2026-01-01T00:00:00.000Z' },
    ] }] }, version: 0 }),
    user: JSON.stringify({ state: { user: { id: 'u1', username: 'Alex', stats: { currentStreak: 5, lastStudyDate: '2026-12-23', totalReviews: 80, score: 800, xp: 800, level: 6, history: { '2026-12-23': 12 } } } }, version: 0 }),
    settings: JSON.stringify({ state: { darkMode: true, ttsSpeed: 0.8, geminiApiKey: 'cle-factice', aiProviders: [{ id: 'gemini', apiKey: 'cle-factice', enabled: true, models: { primary: 'gemini-2.5-flash' } }] }, version: 2 }),
};

let App: () => React.JSX.Element;
beforeEach(async () => {
    vi.resetModules();
    localStorage.clear();
    sessionStorage.clear();
    vi.stubEnv('VITE_SUPABASE_URL', 'http://base.test');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'x');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() { }, removeEventListener() { } }));
    vi.stubGlobal('speechSynthesis', { getVoices: () => [{ name: 'fr', lang: 'fr-FR' }], cancel() { }, speak() { } });
    localStorage.setItem('energenie6p-decks-v1', OLD.decks);
    localStorage.setItem('energenie-settings', OLD.settings);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const start = async () => { App = (await import('./App')).default; return render(<App />); };
const stored = (name: string) => JSON.parse(localStorage.getItem(name)!).state;

describe("Passage depuis l'ancienne version", () => {
    it('garde paquets, statistiques et réglages, et retire toute clé du stockage partagé', async () => {
        localStorage.setItem('srs-auth-storage', OLD.user);
        await start();
        expect(screen.getByText('Mon paquet')).toBeTruthy();
        fireEvent.click(screen.getByTitle('Mode Sombre/Clair'));
        expect(stored('energenie-settings')).toMatchObject({ darkMode: false, ttsSpeed: 0.8 });
        expect(localStorage.getItem('energenie-settings')).not.toContain('cle-factice');
        expect(stored('energenie6p-decks-v1').decks).toEqual(JSON.parse(OLD.decks).state.decks);
        expect(stored('srs-auth-storage').user).toEqual(JSON.parse(OLD.user).state.user);
    });

    it('au clavier, « 2 » fait avancer une carte sue avec effort au lieu de la remettre à zéro', async () => {
        localStorage.setItem('srs-auth-storage', OLD.user);
        await start();
        fireEvent.click(screen.getByText('Mon paquet'));
        fireEvent.keyDown(window, { code: 'Space' });
        expect(screen.getByText('Dur (2)').parentElement!.textContent).toContain('4 mois');
        fireEvent.keyDown(window, { key: '2' });
        const [c1, c2] = stored('energenie6p-decks-v1').decks[0].cards;
        expect(c1.interval).toBe(15);
        expect(c2).toMatchObject({ interval: 120, repetition: 6 });
        expect(c2.reviewedAt).toBeTruthy();
    });
});

describe('Service en ligne', () => {
    it("absent : le dit, propose le mode invité et n'affiche pas la connexion ; de retour : se réactive seul", async () => {
        await start();
        await screen.findByText('Le service en ligne ne répond pas.');
        expect(screen.queryByText('Se connecter')).toBeNull();
        expect(screen.getByText('Commencer sans compte')).toBeTruthy();
        vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));
        window.dispatchEvent(new Event('online'));
        await screen.findByText('Se connecter');
        expect(screen.queryByText('Le service en ligne ne répond pas.')).toBeNull();
    });

    it('absent : la Communauté et les liens ne sont pas proposés', async () => {
        await start();
        await screen.findByText('Le service en ligne ne répond pas.');
        fireEvent.click(screen.getByText('Commencer sans compte'));
        fireEvent.click(screen.getByText('Ajouter du contenu'));
        expect(screen.queryByText('Communauté')).toBeNull();
        expect(screen.getByText('Importer un Fichier')).toBeTruthy();
    });
});

describe("Clé d'IA", () => {
    it("reste dans l'onglet, sert au bon fournisseur, puis s'efface", async () => {
        await start();
        fireEvent.click(screen.getByText('Commencer sans compte'));
        fireEvent.click(screen.getByTitle('Paramètres'));
        fireEvent.change(screen.getByLabelText('Clé API personnelle'), { target: { value: 'cle-factice' } });
        fireEvent.click(screen.getByText('Utiliser cette clé'));
        expect(sessionStorage.getItem('energenie6p-cle-ia')).toContain('cle-factice');
        expect(JSON.stringify({ ...localStorage })).not.toContain('cle-factice');
        expect(document.body.innerHTML).not.toContain('cle-factice');

        const send = vi.fn(async (_url: unknown, _init?: RequestInit) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '[{"question":"Q","answer":"R"}]' }] } }] }), { status: 200 }));
        vi.stubGlobal('fetch', send);
        const { generateFlashcardsFromText } = await import('./services/llm-service');
        expect(await generateFlashcardsFromText('Un cours', 5)).toEqual([{ question: 'Q', answer: 'R', tag: undefined }]);
        expect(String(send.mock.calls[0][0])).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\//);
        expect(String(send.mock.calls[0][0])).not.toContain('cle-factice');

        fireEvent.click(screen.getByText('Effacer la clé'));
        await waitFor(() => expect(sessionStorage.getItem('energenie6p-cle-ia')).toBeNull());
        await expect(generateFlashcardsFromText('Un cours', 5)).rejects.toThrow("Aucune clé d'IA");
    });
});
