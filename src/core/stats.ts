export interface QuizResult { date: string; score: number; max: number; deckName: string }

export interface UserStats {
    currentStreak: number;
    lastStudyDate: string;
    totalReviews: number;
    score: number;
    xp: number;
    level: number;
    /** Nombre de cartes révisées par jour (« AAAA-MM-JJ »). */
    history?: Record<string, number>;
    quizHistory?: QuizResult[];
}

export const emptyStats = (): UserStats =>
    ({ currentStreak: 0, lastStudyDate: '', totalReviews: 0, score: 0, xp: 0, level: 1, history: {} });

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);
const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Remet en forme des statistiques lues dans un fichier ou en ligne, sans perdre les champs inconnus. */
export function normalizeStats(raw?: unknown): UserStats {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
    const history: Record<string, number> = {};
    // energenie6-srs-web-lite compte par appareil : { appareil: { jour: [réponses, gain] } }.
    for (const days of Object.values(r.devices || {}) as Record<string, any>[]) {
        for (const [day, entry] of Object.entries(days || {})) {
            if (isDay(day)) history[day] = (history[day] || 0) + num(entry?.[0]);
        }
    }
    for (const [day, count] of Object.entries(r.history || {})) {
        if (isDay(day)) history[day] = Math.max(history[day] || 0, num(count));
    }
    const lastDay = Object.keys(history).filter((d) => history[d]).sort().pop() || '';
    const lastStudyDate = isDay(r.lastStudyDate) && r.lastStudyDate > lastDay ? r.lastStudyDate : lastDay;
    return {
        ...r,
        currentStreak: num(r.currentStreak),
        lastStudyDate,
        totalReviews: Math.max(num(r.totalReviews), Object.values(history).reduce((a, b) => a + b, 0)),
        score: num(r.score),
        xp: num(r.xp),
        level: Math.max(1, num(r.level)),
        history,
        quizHistory: Array.isArray(r.quizHistory) ? r.quizHistory : [],
    };
}

/** Jours consécutifs révisés, en remontant depuis le dernier jour connu. */
function streakFrom(history: Record<string, number>, last: string): number {
    if (!last) return 0;
    const day = new Date(`${last}T12:00:00Z`);
    let count = 0;
    while (history[day.toISOString().slice(0, 10)]) {
        count++;
        day.setUTCDate(day.getUTCDate() - 1);
    }
    return count;
}

/** Garde le meilleur des deux côtés : fusionner deux fois donne le même résultat. */
export function mergeStats(first?: unknown, second?: unknown): UserStats {
    const a = normalizeStats(first);
    const b = normalizeStats(second);
    const history = { ...a.history };
    for (const [day, count] of Object.entries(b.history!)) history[day] = Math.max(history[day] || 0, count);
    const lastStudyDate = a.lastStudyDate > b.lastStudyDate ? a.lastStudyDate : b.lastStudyDate;
    const streak = Math.max(
        a.lastStudyDate === lastStudyDate ? a.currentStreak : 0,
        b.lastStudyDate === lastStudyDate ? b.currentStreak : 0,
        streakFrom(history, lastStudyDate)
    );
    const quizzes = new Map([...b.quizHistory!, ...a.quizHistory!].map((q) => [`${q?.date}|${q?.deckName}`, q]));
    return {
        ...b,
        ...a,
        currentStreak: streak,
        lastStudyDate,
        totalReviews: Math.max(a.totalReviews, b.totalReviews, Object.values(history).reduce((x, y) => x + y, 0)),
        score: Math.max(a.score, b.score),
        xp: Math.max(a.xp, b.xp),
        level: Math.max(a.level, b.level),
        history,
        quizHistory: [...quizzes.values()].sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 50),
    };
}
