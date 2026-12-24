import type { Card, Deck } from '../store/useDeckStore';
import { normalizeStats, type UserStats } from './stats';

/** Format commun avec energenie6-srs-web-lite, qui sait fusionner ce fichier. */
export const BACKUP_FORMAT = 'energenie-sauvegarde';

export interface Backup { decks: Deck[]; stats: UserStats }

const text = (value: unknown) => (typeof value === 'string' ? value : value == null ? '' : String(value));
const positive = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;

function readCard(raw: any, index: number, deckId: string): Card | null {
    if (!raw || typeof raw !== 'object') return null;
    const { dueDate, reviewedAt, distractors, log, ...rest } = raw;
    const card: Card = {
        ...rest,
        id: text(raw.id) || `${deckId}-c${index}`,
        question: text(raw.question),
        answer: text(raw.answer),
        interval: positive(raw.interval, 0),
        repetition: positive(raw.repetition, 0),
        easeFactor: Math.max(1.3, positive(raw.easeFactor, 2.5)),
    };
    if (!card.question && !card.answer) return null;
    if (!Number.isNaN(Date.parse(text(dueDate)))) card.dueDate = dueDate;
    if (!Number.isNaN(Date.parse(text(reviewedAt)))) card.reviewedAt = reviewedAt;
    if (Array.isArray(distractors)) card.distractors = distractors.map(text).filter(Boolean);
    if (Array.isArray(log)) card.log = log.filter((e) => Array.isArray(e) && typeof e[0] === 'number');
    return card;
}

/** Remet un paquet en forme : un fichier abîmé ne doit pas casser l'affichage. */
export function readDeck(raw: any): Deck | null {
    if (!raw || typeof raw !== 'object') return null;
    const id = text(raw.id);
    if (!id || !Array.isArray(raw.cards)) return null;
    const cards = raw.cards.map((c: any, i: number) => readCard(c, i, id)).filter((c: Card | null): c is Card => !!c);
    return {
        ...raw,
        id,
        title: text(raw.title) || 'Sans titre',
        description: text(raw.description),
        cardCount: cards.length,
        mastery: positive(raw.mastery, 0),
        tags: Array.isArray(raw.tags) ? raw.tags.map(text) : [],
        cards,
    };
}

export function buildBackup(decks: Deck[], rawStats: unknown, date = new Date()): string {
    const stats = normalizeStats(rawStats) as UserStats & { devices?: Record<string, Record<string, [number, number]>> };
    if (stats.devices) {
        // La version lite ne lit que ses compteurs par appareil : les jours révisés ici y sont ajoutés.
        const { energenie6p: _, ...others } = stats.devices;
        const extra: Record<string, [number, number]> = {};
        for (const [day, count] of Object.entries(stats.history!)) {
            const known = Object.values(others).reduce((n, days) => n + (days?.[day]?.[0] || 0), 0);
            if (count > known) extra[day] = [count - known, 0];
        }
        stats.devices = { ...others, energenie6p: extra };
    }
    const full = decks.map((d) => ({ ...d, cards: d.cards || [], cardCount: d.cards?.length || 0 }));
    return JSON.stringify({ format: BACKUP_FORMAT, version: 7, date: date.toISOString(), decks: full, stats });
}

export const isBackup = (data: any) => data?.format === BACKUP_FORMAT && Array.isArray(data.decks);

export function readBackup(content: string): Backup {
    let data: any;
    try {
        data = JSON.parse(content.replace(/^\uFEFF/, ''));
    } catch {
        throw new Error("Ce fichier est abîmé ou n'est pas une sauvegarde.");
    }
    if (!isBackup(data)) throw new Error("Ce fichier n'est pas une sauvegarde complète EnerGénie.");
    const decks = (data.decks as unknown[]).map(readDeck).filter((d): d is Deck => !!d);
    if (data.decks.length > 0 && decks.length === 0) throw new Error('Aucun paquet lisible dans ce fichier.');
    return { decks, stats: normalizeStats(data.stats) };
}

/** Copie destinée à quelqu'un d'autre : les cartes, sans la progression de leur auteur. */
export function withoutProgress(deck: Deck): Deck {
    const cards = (deck.cards || []).map(({ id, question, answer, tag, distractors }): Card => ({
        id, question, answer, tag, distractors, interval: 0, repetition: 0, easeFactor: 2.5
    }));
    const { id, title, description, tags } = deck;
    return { id, title, description, tags, cards, cardCount: cards.length, mastery: 0 };
}
