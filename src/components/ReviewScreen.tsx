import React, { useState, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { useDeckStore } from '../store/useDeckStore';
import { useAuthStore } from '../store/useAuthStore';
import { useSettingsStore } from '../store/useSettingsStore'; // [NEW]

import { TtsService } from '../services/tts-service';
import { Flashcard } from './Flashcard';
import { calculateSm2, formatInterval, GRADES, gradeFromKey } from '../core/sm2';

interface ReviewScreenProps {
    deckId: string;
    mode?: 'standard' | 'difficult' | 'cramming';
    onBack: () => void;
}

export const ReviewScreen: React.FC<ReviewScreenProps> = ({ deckId, mode = 'standard', onBack }) => {
    const { getDeck, decks, updateCard } = useDeckStore();
    const { ttsEnabled, ttsSpeed, readingModeDelay, setValues, ttsVoice } = useSettingsStore();

    // Derived state
    const isUrgencyMode = mode === 'cramming';

    // Initialize cards based on deckId and mode
    const [cards, setCards] = useState(() => {
        let initialCards;
        if (deckId === 'all') {
            initialCards = decks.flatMap(d => d.cards || []).sort(() => Math.random() - 0.5).slice(0, 50);
        } else {
            const deck = getDeck(deckId);
            initialCards = deck?.cards || []; // Use empty array if deck undefined
        }

        // Apply filters based on mode
        if (mode === 'difficult') {
            // Filter: EaseFactor < 2.5 OR Interval <= 1
            initialCards = initialCards.filter(c => (c.easeFactor || 2.5) < 2.5 || (c.interval || 0) <= 1);
        } else if (mode === 'standard') {
            // [SRS Mode]: Show only Due Cards
            // Logic: (!dueDate) OR (dueDate <= now)
            const now = new Date();
            initialCards = initialCards.filter(c => {
                if (!c.dueDate) return true; // New/Legacy card
                return new Date(c.dueDate) <= now;
            });
        }
        // If mode === 'cramming', we take ALL cards (no filter), just shuffled.

        // Shuffle
        return [...initialCards].sort(() => Math.random() - 0.5);
    });

    const [index, setIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [finished, setFinished] = useState(false);
    // const [dailyCount, setDailyCount] = useState(0); // Removed unused, but maybe keep for future? linter complains.

    // Gamification state
    const [sessionStreak, setSessionStreak] = useState(0);
    const [showInterlude, setShowInterlude] = useState<string | null>(null);

    const { updateStats } = useAuthStore();

    // Keyboard Shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (finished || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;

            // Flip / Space
            if (e.code === 'Space' || e.key === 'w' || e.key === 'z') { // z for azerty gamers
                if (!isFlipped) setIsFlipped(true);
            }

            // Grading (Only if flipped)
            if (isFlipped) {
                const grade = gradeFromKey(e.key);
                if (grade !== null) handleNext(grade);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isFlipped, finished, index]); // Dep on isFlipped is crucial

    // TTS Effect for "Reading Mode"
    useEffect(() => {
        if (!ttsEnabled || finished || !cards[index]) return;

        const card = cards[index];
        TtsService.cancel();

        // Speak Question
        TtsService.speak(card.question, ttsVoice, ttsSpeed, () => {
            // After question, wait for delay then speak answer (if not already flipped manually)
            if (readingModeDelay > 0) {
                setTimeout(() => {
                    if (!isFlipped) { // Only auto-speak if user hasn't interacted
                        TtsService.speak(card.answer, ttsVoice, ttsSpeed);
                        // Optional: Auto-flip? For now just speak.
                    }
                }, readingModeDelay * 1000);
            }
        });

        return () => TtsService.cancel();
    }, [index, ttsEnabled]);

    // Speak Answer when flipped manually
    useEffect(() => {
        if (isFlipped && ttsEnabled && cards[index]) {
            TtsService.speak(cards[index].answer, ttsVoice, ttsSpeed);
        }
    }, [isFlipped]);


    // If no cards found
    if (cards.length === 0) {
        // ... (Keep existing empty state)
        return (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-2">{mode === 'cramming' ? 'Oups !' : 'À jour !'}</h2>
                <p className="text-gray-500 mb-6">
                    {mode === 'difficult'
                        ? 'Aucune carte difficile trouvée ! 🎉 Tu maîtrises tout.'
                        : mode === 'standard'
                            ? "Rien à revoir pour l'instant dans ce paquet. « Urgence » permet de tout revoir sans changer les dates."
                            : 'Ce paquet est vide ou introuvable.'}
                </p>
                <button onClick={onBack} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-xl font-bold">Retour</button>
            </div>
        );
    }

    const currentCard = cards[index];

    const delay = (quality: number) => isUrgencyMode ? '' : formatInterval(calculateSm2({
        interval: currentCard.interval || 0,
        repetition: currentCard.repetition || 0,
        easeFactor: currentCard.easeFactor || 2.5,
    }, quality).interval);

    const handleNext = (quality: number) => {
        TtsService.cancel();

        // Gamification Logic
        let points = 10;
        let newStreak = sessionStreak;

        if (quality === GRADES.easy) points += 5;
        if (quality >= 3) {
            newStreak++;
            setSessionStreak(newStreak);
            if ([3, 5, 10, 20].includes(newStreak)) triggerInterlude(newStreak);
        } else {
            setSessionStreak(0);
        }
        updateStats(points);

        // SRS Logic (Skipped if Urgency Mode)
        if (!isUrgencyMode) {
            const currentCard = cards[index];
            const oldState = {
                interval: (currentCard as any).interval || 0,
                repetition: (currentCard as any).repetition || 0,
                easeFactor: (currentCard as any).easeFactor || 2.5,
            };
            const newState = calculateSm2(oldState, quality);

            // Calculate Due Date
            const nextReview = new Date();
            nextReview.setDate(nextReview.getDate() + newState.interval);

            const updatedCard = {
                ...currentCard,
                ...newState,
                dueDate: nextReview.toISOString(),
                reviewedAt: new Date().toISOString(),
                // Une carte venue d'energenie6-srs-web-lite porte un journal : il doit rester complet.
                ...(currentCard.log ? { log: [...currentCard.log, [Date.now(), quality < 3 ? 1 : quality - 1] as [number, number]] } : {})
            };

            // Update local state (Optimistic)
            const newCards = [...cards];
            newCards[index] = updatedCard;
            setCards(newCards);

            // Persist to Store
            if (deckId !== 'all') {
                updateCard(deckId, updatedCard satisfies any);
            }
        }

        setIsFlipped(false);
        if (index < cards.length - 1) {
            setTimeout(() => setIndex(index + 1), 100);
        } else {
            setFinished(true);
        }
    };

    // ... (Keep triggerInterlude and Finished view)
    const triggerInterlude = (streak: number) => {
        const messages: Record<number, string> = {
            3: "Bien joué ! 🔥",
            5: "Tu es chaud ! 🚀",
            10: "Génie en action ! ⚡",
            20: "IRRÊTABLE ! 🤯"
        };
        setShowInterlude(messages[streak] || "Super !");
        setTimeout(() => setShowInterlude(null), 2000);
    };

    if (showInterlude) {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
                <div className="text-center animate-bounce-in">
                    <div className="text-6xl mb-4">🏆</div>
                    <h2 className="text-4xl font-extrabold text-white text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500">{showInterlude}</h2>
                    <p className="text-white/80 mt-2 font-bold text-xl">Combo x{sessionStreak} !</p>
                </div>
            </div>
        );
    }

    if (finished) {
        return (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center animate-fade-in">
                <h2 className="text-3xl font-extrabold text-gray-800 mb-2">Session Terminée ! 🎉</h2>
                <p className="text-gray-500 mb-8">Tu as révisé {cards.length} cartes.</p>
                <div className="flex gap-4">
                    <button onClick={onBack} className="px-8 py-3 bg-primary text-white rounded-full font-semibold shadow-lg hover:bg-primaryDark transition-all">Retour à l'accueil</button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full max-w-lg mx-auto p-4">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="text-primary font-semibold hover:underline">← Retour</button>

                <div className="flex items-center gap-2">
                    {/* Urgency Indicator */}
                    {isUrgencyMode && (
                        <div className="bg-red-100 text-red-600 px-3 py-1 rounded-full text-xs font-bold animate-pulse flex items-center gap-1">
                            🚨 CRAMMING
                        </div>
                    )}

                    <button
                        onClick={() => setValues({ ttsEnabled: !ttsEnabled })}
                        className={`p-2 rounded-full transition-colors ${ttsEnabled ? 'bg-blue-100 text-blue-600' : 'text-gray-400 hover:bg-gray-100'}`}
                        title="Activer/Désactiver Lecture Audio"
                    >
                        <Volume2 size={20} />
                    </button>
                    <span className="text-gray-600 dark:text-gray-300 font-medium text-sm ml-2">
                        {index + 1} / {cards.length}
                    </span>
                </div>
            </div>

            {/* Card Area */}
            <div className="flex-1 flex items-center justify-center mb-8 relative">
                {isUrgencyMode && (
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -mt-4 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm z-10">
                        MODE URGENCE
                    </div>
                )}
                <Flashcard
                    question={currentCard.question}
                    answer={currentCard.answer}
                    isFlipped={isFlipped}
                    onFlip={() => {
                        setIsFlipped(!isFlipped);
                        // If flipping manually, cancel any pending auto-answer speech
                        if (!isFlipped) TtsService.cancel();
                    }}
                />
            </div>

            {/* Controls */}
            {isFlipped ? (
                <>
                    <div className="grid grid-cols-4 gap-2 animate-slide-up">
                        <GradeBtn label="À Revoir (1)" color="bg-red-100 text-red-600 border-red-200" onClick={() => handleNext(GRADES.again)} sub={delay(GRADES.again)} />
                        <GradeBtn label="Dur (2)" color="bg-orange-100 text-orange-600 border-orange-200" onClick={() => handleNext(GRADES.hard)} sub={delay(GRADES.hard)} />
                        <GradeBtn label="Bien (3)" color="bg-green-100 text-green-600 border-green-200" onClick={() => handleNext(GRADES.good)} sub={delay(GRADES.good)} />
                        <GradeBtn label="Facile (4)" color="bg-cyan-100 text-cyan-600 border-cyan-200" onClick={() => handleNext(GRADES.easy)} sub={delay(GRADES.easy)} />
                    </div>
                    <div className="text-center mt-2 text-xs text-gray-400 dark:text-gray-500 font-mono hidden md:block">
                        Raccourcis Clavier: 1 - 2 - 3 - 4
                    </div>
                </>
            ) : (
                <button onClick={() => setIsFlipped(true)} className="w-full py-3 text-center text-gray-600 dark:text-gray-300 text-sm">
                    Voir la réponse (carte ou <span className="font-bold border border-gray-300 dark:border-gray-600 rounded px-1">Espace</span>)
                </button>
            )}
        </div>
    );
};

const GradeBtn = ({ label, color, sub, onClick }: any) => (
    <button
        onClick={onClick}
        className={`flex flex-col items-center justify-center py-3 rounded-xl border-b-4 transition-all active:border-b-0 active:translate-y-1 ${color}`}
    >
        <span className="font-bold text-xs md:text-sm">{label}</span>
        <span className="text-[10px] opacity-75 mt-1">{sub}</span>
    </button>
);
