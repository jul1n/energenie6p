import { buildBackup, readDeck } from '../src/core/backup';
import { mergeStats, type UserStats } from '../src/core/stats';
import type { Deck } from '../src/store/useDeckStore';

/** Là où l'ancienne application range les paquets, puis le compte et les statistiques. */
export const CLES = ['energenie6p-decks-v1', 'srs-auth-storage'] as const;

export interface Progression {
    /** « illisible » : il y a quelque chose, mais les paquets ne peuvent pas être lus. */
    etat: 'vide' | 'presente' | 'illisible';
    decks: Deck[];
    stats: UserStats;
    cartes: number;
    revisees: number;
    /** Paquets ou cartes laissés de côté, car vides ou abîmés. */
    ecartes: number;
    statsIllisibles: boolean;
}

type Lecteur = Pick<Storage, 'getItem'>;

/** Contenu enregistré par l'application, `undefined` s'il n'y a rien. Lève une erreur s'il est abîmé. */
function lire(stockage: Lecteur, cle: string): any {
    const brut = stockage.getItem(cle);
    if (brut === null) return undefined;
    const state = JSON.parse(brut)?.state;
    if (!state || typeof state !== 'object') throw new Error('Contenu inattendu');
    return state;
}

/** Lit la progression sans jamais rien écrire. */
export function lireProgression(stockage: Lecteur): Progression {
    const p: Progression = { etat: 'vide', decks: [], stats: mergeStats(), cartes: 0, revisees: 0, ecartes: 0, statsIllisibles: false };
    try {
        const compte = lire(stockage, CLES[1]);
        // Le compte et l'invité de cet appareil révisent les mêmes paquets : on garde le meilleur des deux.
        p.stats = mergeStats(compte?.user?.stats, compte?.guest?.stats);
    } catch {
        p.statsIllisibles = true;
    }
    try {
        const bruts = lire(stockage, CLES[0])?.decks;
        if (bruts !== undefined && !Array.isArray(bruts)) throw new Error('Contenu inattendu');
        for (const brut of bruts || []) {
            const deck = readDeck(brut && !brut.cards ? { ...brut, cards: [] } : brut);
            if (!deck) { p.ecartes++; continue; }
            p.decks.push(deck);
            p.ecartes += (brut.cards?.length || 0) - deck.cards!.length;
        }
        if (bruts?.length && !p.decks.length) throw new Error('Aucun paquet lisible');
    } catch {
        return { ...p, etat: 'illisible', decks: [] };
    }
    const cartes = p.decks.flatMap((d) => d.cards || []);
    p.cartes = cartes.length;
    p.revisees = cartes.filter((c) => c.dueDate || c.repetition || c.interval || c.log?.length).length;
    if (p.decks.length || p.stats.totalReviews) p.etat = 'presente';
    else if (p.statsIllisibles) p.etat = 'illisible';
    return p;
}

export const fichier = (p: Progression, date = new Date()) => buildBackup(p.decks, p.stats, date);

/** Copie telle quelle, pour ne rien perdre quand le contenu est abîmé. */
export const copieBrute = (stockage: Lecteur) =>
    JSON.stringify({ format: 'energenie6p-copie-brute', contenu: Object.fromEntries(CLES.map((c) => [c, stockage.getItem(c)])) });

export const NOUVELLE = 'https://houss.in/pe/';
export const avecPartage = (adresse: string, shareId: string | null) =>
    shareId ? `${adresse}?shareId=${encodeURIComponent(shareId)}` : adresse;
