// Le calcul d'EnerGénie6P, repris tel quel de src/core/sm2.ts (sans les types).
export function calculateSm2(currentState, quality) {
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

export function formatInterval(days) {
    if (days < 30) return `${days} j`;
    if (days < 365) return `${Math.round(days / 30)} mois`;
    const years = Math.round(days / 36.5) / 10;
    return `${String(years).replace('.', ',')} an${years >= 2 ? 's' : ''}`;
}

export const NEUVE = { interval: 0, repetition: 0, easeFactor: 2.5 };

/* Le code ne calcule que des dates. La pente est une hypothèse de cette page :
   il reste 75 % du souvenir au jour prévu. */
export const AU_RAPPEL = 0.75;
export const souvenir = (jours, intervalle) => AU_RAPPEL ** (jours / intervalle);
