import type { Card, Deck } from '../store/useDeckStore';

const DAY = 86_400_000;

/**
 * Date de la dernière révision, en millisecondes (0 si la carte n'a jamais été révisée).
 * Les anciennes cartes n'ont pas « reviewedAt » : on la déduit de l'échéance moins l'intervalle.
 */
export function reviewTime(card: Card): number {
    const known = Date.parse(card.reviewedAt || '');
    if (!Number.isNaN(known)) return known;
    const due = Date.parse(card.dueDate || '');
    return Number.isNaN(due) ? 0 : due - (card.interval || 0) * DAY;
}

/** La révision la plus récente donne la progression ; la modification la plus récente donne le texte. */
export function mergeCard(local: Card, other: Card): Card {
    const recent = reviewTime(other) > reviewTime(local) ? other : local;
    const editDiff = (other.editedAt || 0) - (local.editedAt || 0);
    const text = editDiff > 0 ? other : editDiff < 0 ? local : recent;
    const rest = text === local ? other : local;

    const merged: Card = {
        ...rest,
        ...text,
        interval: recent.interval,
        repetition: recent.repetition,
        easeFactor: recent.easeFactor,
        dueDate: recent.dueDate,
        reviewedAt: recent.reviewedAt,
    };
    if (!text.distractors?.length && rest.distractors?.length && rest.answer === text.answer) {
        merged.distractors = rest.distractors;
    }
    if (local.log || other.log) {
        const byTime = new Map([...(other.log || []), ...(local.log || [])].map((entry) => [entry[0], entry]));
        merged.log = [...byTime.values()].sort((a, b) => a[0] - b[0]);
    }
    return merged;
}

/** Fusion carte par carte. « deleted » contient les cartes (« paquet/carte ») supprimées ici. */
export function mergeDeck(local: Deck, other: Deck, deleted: Record<string, number> = {}, keepTitle = true): Deck {
    const theirs = new Map((other.cards || []).map((c) => [c.id, c]));
    const cards = (local.cards || []).map((c) => {
        const match = theirs.get(c.id);
        theirs.delete(c.id);
        return match ? mergeCard(c, match) : c;
    });
    cards.push(...[...theirs.values()].filter((c) => !deleted[`${local.id}/${c.id}`]));
    const { title, description, tags } = keepTitle ? local : other;
    return { ...local, title, description, tags, cards, cardCount: cards.length };
}

/** Écriture stable : la base réordonne les clés, on compare donc sans tenir compte de leur ordre. */
export function stable(value: unknown): string {
    return JSON.stringify(value, (_, v) =>
        v && typeof v === 'object' && !Array.isArray(v)
            ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
            : v
    );
}
