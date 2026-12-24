
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Brain, CheckCircle, XCircle, Sparkles } from 'lucide-react';
import { useDeckStore, Card } from '../store/useDeckStore';
import { AiService } from '../services/AiService';
import { CrowdService } from '../services/crowd';
import { useAuthStore } from '../store/useAuthStore';
import { hasAiKey, useSettingsStore } from '../store/useSettingsStore';

interface QuizScreenProps {
    deckId: string;
    onBack: () => void;
}

export const QuizScreen: React.FC<QuizScreenProps> = ({ deckId, onBack }) => {
    const { getDeck, updateCard, decks } = useDeckStore();
    const { addQuizResult, addXp } = useAuthStore();
    const hasAi = useSettingsStore(hasAiKey);

    const deck = getDeck(deckId); // Get fresh deck data

    // Select random 5 cards or less
    const [questions] = useState(() => {
        const allCards = deck?.cards || [];
        return [...allCards].sort(() => Math.random() - 0.5).slice(0, 5);
    });

    const [index, setIndex] = useState(0);
    // Initialize optionsMap with EXISTING data from store
    const [optionsMap, setOptionsMap] = useState<{ [key: string]: string[] }>(() => {
        const map: { [key: string]: string[] } = {};
        questions.forEach(q => {
            if (q.distractors && q.distractors.length > 0) {
                map[q.question] = q.distractors;
            }
        });
        return map;
    });

    // Check if we actually need to generate anything
    const [initializing, setInitializing] = useState(() => {
        // If all selected questions already have distractors, skip init
        const needsGeneration = questions.some(q => !q.distractors || q.distractors.length === 0);
        return needsGeneration && hasAi; // Only init time if we have API key and work to do
    });

    const [generationProgress, setGenerationProgress] = useState(0);
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [score, setScore] = useState(0);
    const [finished, setFinished] = useState(false);

    // Initial Batch Generation
    useEffect(() => {
        const initQuiz = async () => {
            // Filter cards that actually need generation (not in local cache)
            const cardsToProcess = questions.filter(q => !optionsMap[q.question]);

            if (cardsToProcess.length === 0) {
                setInitializing(false);
                return;
            }

            try {
                setGenerationProgress(10);
                console.log(">> [QuizScreen] Checking Collective Intelligence...");

                // 1. Check CrowdService (Supabase cache)
                // We do this even without API Key, because reading is free/cheap!
                // Wait... actually CrowdService needs supabase client.
                const crowdHits = await CrowdService.checkBatch(cardsToProcess.map(c => c.question));

                // Update map with crowd hits
                setOptionsMap(prev => ({ ...prev, ...crowdHits }));

                // Save Crowd Hits to Local Deck Store immediately
                Object.entries(crowdHits).forEach(([qText, distractors]) => {
                    const card = cardsToProcess.find(c => c.question === qText);
                    if (card) {
                        updateCard(deckId, { ...card, distractors });
                    }
                });

                // 2. Identify what is STILL missing
                const stillMissing = cardsToProcess.filter(q => !crowdHits[q.question]);

                if (stillMissing.length === 0) {
                    console.log(">> [QuizScreen] pure Crowd Success! 100% found.");
                    setGenerationProgress(100);
                    setTimeout(() => setInitializing(false), 500);
                    return;
                }

                // 3. If missing, check API Key
                if (!hasAi) {
                    // Can't generate rest. Just finish.
                    setInitializing(false);
                    return;
                }

                setGenerationProgress(30);
                console.log(`>> [QuizScreen] Generating ${stillMissing.length} missing with AI...`);

                const distractorsMap = await AiService.generateBatchDistractors(
                    stillMissing.map(q => ({ question: q.question, answer: q.answer })),
                    deck?.title
                );

                setGenerationProgress(80);

                // 4. Update Local State & Store
                setOptionsMap(prev => ({ ...prev, ...distractorsMap }));

                stillMissing.forEach(card => {
                    const generated = distractorsMap[card.question];
                    if (generated && generated.length >= 3) {
                        updateCard(deckId, { ...card, distractors: generated });
                    }
                });

                setGenerationProgress(100);
                setTimeout(() => setInitializing(false), 500);

            } catch (err: any) {
                console.error(">> [QuizScreen] Init Failed:", err);
                // Non-critical background error mostly
                setInitializing(false);
            }
        };

        if (initializing) {
            initQuiz();
        }

    }, []); // Run once on mount


    const currentCard = questions[index];

    // Get options for current card (Standard/API or Fallback)
    const currentOptions = React.useMemo(() => {
        if (!currentCard) return [];

        let distractors = optionsMap[currentCard.question];

        // Sans IA, les mauvaises réponses viennent des autres cartes : du paquet d'abord, puis des autres paquets
        if (!distractors || distractors.length < 3) {
            const pick = (list: Card[]) => list.map(c => c.answer).sort(() => Math.random() - 0.5);
            const others = [...pick(deck?.cards || []), ...pick(decks.filter(d => d.id !== deckId).flatMap(d => d.cards || []))];
            distractors = [...new Set([...(distractors || []), ...others])].filter(a => a && a !== currentCard.answer).slice(0, 3);
        }

        // Always shuffle
        return [...distractors, currentCard.answer].sort(() => Math.random() - 0.5);
    }, [currentCard, optionsMap]);


    const handleAnswer = (option: string) => {
        if (selectedOption) return; // Prevent double click

        setSelectedOption(option);
        const isCorrect = option === currentCard.answer;

        if (isCorrect) {
            setScore(s => s + 1);
        }

        // Wait then next
        setTimeout(() => {
            if (index < questions.length - 1) {
                setIndex(i => i + 1);
                setSelectedOption(null);
            } else {
                finishQuiz(score + (isCorrect ? 1 : 0));
            }
        }, 1500);
    };

    const finishQuiz = (finalScore: number) => {
        setFinished(true);
        addQuizResult(finalScore, questions.length, deck?.title || "Inconnu");
        addXp(finalScore * 15); // 15 XP per correct answer
    };

    if (!deck) return <div>Deck introuvable</div>;
    if (questions.length === 0) {
        return (
            <div className="flex flex-col items-center p-6 text-center">
                <p className="text-gray-600 dark:text-gray-300 mb-6">Ce paquet ne contient aucune carte.</p>
                <button onClick={onBack} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-xl font-bold">Retour</button>
            </div>
        );
    }

    // Loading Splash Screen
    if (initializing) {
        return (
            <div className="fixed inset-0 z-50 bg-white dark:bg-gray-900 flex flex-col items-center justify-center p-6 animate-fade-in">
                <div className="relative mb-8">
                    <div className="absolute inset-0 bg-purple-500 blur-xl opacity-20 animate-pulse rounded-full"></div>
                    <Brain className="text-purple-600 dark:text-purple-400 relative z-10 animate-bounce" size={64} />
                    <Sparkles className="absolute -top-4 -right-4 text-yellow-400 animate-spin-slow" size={32} />
                </div>

                <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-2 text-center">
                    Génération du QCM
                </h2>
                <p className="text-gray-500 dark:text-gray-400 text-center mb-8 max-w-xs">
                    L'IA analyse votre deck et prépare des pièges sur mesure...
                </p>

                <div className="w-full max-w-xs bg-gray-100 dark:bg-gray-800 rounded-full h-4 overflow-hidden shadow-inner border border-gray-200 dark:border-gray-700">
                    <div
                        className="bg-gradient-to-r from-purple-500 to-indigo-600 h-full transition-all duration-500 ease-out"
                        style={{ width: `${generationProgress}%` }}
                    />
                </div>
                <div className="mt-2 text-sm font-bold text-purple-600 dark:text-purple-400">
                    {generationProgress}%
                </div>
            </div>
        );
    }

    if (finished) {
        return (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center animate-fade-in">
                <div className="w-24 h-24 bg-purple-100 rounded-full flex items-center justify-center mb-6">
                    <Brain className="text-purple-600" size={48} />
                </div>
                <h2 className="text-3xl font-extrabold text-gray-800 dark:text-white mb-2">Quiz Terminé !</h2>
                <div className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600 mb-4">
                    {score} / {questions.length}
                </div>
                <p className="text-gray-500 mb-8">
                    {score === questions.length ? "Incroyable ! Un sans faute. 🏆" :
                        score > questions.length / 2 ? "Bien joué ! Continue comme ça. 💪" :
                            "Encore un peu d'entraînement. 📚"}
                </p>
                <div className="flex gap-4">
                    <button onClick={onBack} className="px-8 py-3 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white rounded-xl font-bold hover:bg-gray-300 transition-colors">
                        Retour au Menu
                    </button>
                    {/* Could add 'Rejouer' or 'Exporter PDF' later */}
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full max-w-lg mx-auto p-4">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white transition-colors">
                    <ArrowLeft />
                </button>
                <div className="font-bold text-gray-700 dark:text-white max-w-[200px] truncate">
                    {deck.title}
                </div>
                <div className="text-purple-600 font-black bg-purple-50 dark:bg-purple-900/30 dark:text-purple-300 px-3 py-1 rounded-full text-sm">
                    {index + 1} / {questions.length}
                </div>
            </div>

            {/* Progress */}
            <div className="w-full bg-gray-100 dark:bg-gray-700 h-2 rounded-full mb-8 overflow-hidden">
                <div className="bg-purple-500 h-full transition-all duration-300" style={{ width: `${((index) / questions.length) * 100}%` }} />
            </div>

            {/* Question */}
            <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 mb-8 flex-1 flex items-center justify-center relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Brain size={100} />
                </div>
                <h3 className="text-2xl font-bold text-center text-gray-800 dark:text-white leading-relaxed z-10">
                    {currentCard.question}
                </h3>
            </div>

            {/* Options */}
            <div className="space-y-3 pb-8">
                {currentOptions.map((opt, idx) => {
                    let stateClass = "bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 border-gray-200 dark:border-gray-600 shadow-sm";

                    if (selectedOption) {
                        if (opt === currentCard.answer) {
                            stateClass = "bg-green-100 border-green-500 text-green-800 dark:bg-green-900/30 dark:text-green-400"; // Correct
                        } else if (opt === selectedOption) {
                            stateClass = "bg-red-100 border-red-500 text-red-800 dark:bg-red-900/30 dark:text-red-400"; // Wrong selected
                        } else {
                            stateClass = "opacity-50 grayscale"; // Others
                        }
                    }

                    return (
                        <button
                            key={idx}
                            onClick={() => handleAnswer(opt)}
                            disabled={!!selectedOption}
                            className={`w-full p-4 rounded-xl border-2 font-semibold text-left transition-all duration-200 relative overflow-hidden group ${stateClass}`}
                        >
                            <span className="relative z-10">{opt}</span>
                            {selectedOption && opt === currentCard.answer && (
                                <CheckCircle className="absolute right-4 top-1/2 -translate-y-1/2 text-green-600" size={20} />
                            )}
                            {selectedOption && opt === selectedOption && opt !== currentCard.answer && (
                                <XCircle className="absolute right-4 top-1/2 -translate-y-1/2 text-red-600" size={20} />
                            )}
                        </button>
                    );
                })}
            </div>

            {!hasAi && (
                <div className="text-center text-xs text-gray-600 dark:text-gray-300 mb-2 py-1 px-3 mx-auto w-fit">
                    Sans clé d'IA, les mauvaises réponses viennent de vos autres cartes.
                </div>
            )}
        </div>
    );
};
