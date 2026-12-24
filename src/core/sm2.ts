export interface ReviewRating {
    rating: 0 | 1 | 2 | 3 | 4 | 5;
}

export interface CardState {
    interval: number;
    repetition: number;
    easeFactor: number;
}

/**
 * Calculates the next state of a flashcard based on the SM-2 algorithm.
 * @param currentState Current state of the card (interval, rep, ease)
 * @param quality User rating (0=À revoir, 3=Dur, 4=Bien, 5=Facile)
 */
export function calculateSm2(
    currentState: CardState,
    quality: number
): CardState {
    let { interval, repetition, easeFactor } = currentState;

    if (quality >= 3) {
        if (repetition === 0) {
            interval = quality === 5 ? 4 : 1;
        } else if (repetition === 1) {
            interval = quality === 3 ? 4 : quality === 5 ? 8 : 6;
        } else {
            const factor = quality === 3 ? 0.8 : quality === 5 ? 1.3 : 1;
            interval = Math.max(1, Math.round(interval * easeFactor * factor));
        }
        repetition += 1;
    } else {
        repetition = 0;
        interval = 1;
    }

    easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (easeFactor < 1.3) easeFactor = 1.3;

    return { interval, repetition, easeFactor };
}

/** Notes des quatre boutons, comme dans energenie6-srs-web-lite. Sous 3, la carte repart de zéro. */
export const GRADES = { again: 0, hard: 3, good: 4, easy: 5 } as const;

/** Raccourcis clavier : 1, 2, 3, 4, ou les lettres du mode Gamer. */
export function gradeFromKey(key: string): number | null {
    switch (key.toLowerCase()) {
        case '1': return GRADES.again;
        case '2': case 'a': case 'q': return GRADES.hard;
        case '3': case 's': return GRADES.good;
        case '4': case 'd': return GRADES.easy;
        default: return null;
    }
}

/** Délai affiché sous un bouton : celui qui sera vraiment appliqué. */
export function formatInterval(days: number): string {
    if (days < 30) return `${days} j`;
    if (days < 365) return `${Math.round(days / 30)} mois`;
    const years = Math.round(days / 36.5) / 10;
    return `${String(years).replace('.', ',')} an${years >= 2 ? 's' : ''}`;
}
