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
 * @param quality User rating (0=Fail, 3=Pass, 5=Bright)
 */
export function calculateSm2(
    currentState: CardState,
    quality: number
): CardState {
    let { interval, repetition, easeFactor } = currentState;

    if (quality >= 3) {
        if (repetition === 0) {
            interval = 1;
        } else if (repetition === 1) {
            interval = 6;
        } else {
            interval = Math.round(interval * easeFactor);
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
