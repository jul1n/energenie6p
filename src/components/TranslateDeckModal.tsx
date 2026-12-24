import React, { useState } from 'react';
import { X, Languages, Loader2, Check } from 'lucide-react';
import { Deck } from '../store/useDeckStore';
import { AiService } from '../services/AiService';
import { hasAiKey, useSettingsStore } from '../store/useSettingsStore';
import { AiKeyPanel } from './AiKeyPanel';

interface TranslateDeckModalProps {
    deck: Deck;
    onClose: () => void;
    onTranslated: (newDeckProp: any) => void;
}

export const TranslateDeckModal: React.FC<TranslateDeckModalProps> = ({ deck, onClose, onTranslated }) => {
    const [targetLang, setTargetLang] = useState('Anglais');
    const [loading, setLoading] = useState(false);
    const hasAi = useSettingsStore(hasAiKey);

    const languages = [
        "Anglais", "Espagnol", "Allemand", "Italien",
        "Portugais", "Français", "Japonais", "Chinois", "Russe"
    ];

    const handleTranslate = async () => {
        setLoading(true);

        try {
            if (!deck.cards) throw new Error("Deck vide");

            // 1. Translate Cards
            const translatedCards = await AiService.translateDeck(deck.cards, targetLang, deck.title);

            // 2. Create New Deck Structure
            const newDeck = {
                ...deck,
                id: Math.random().toString(36).substring(2, 9),
                title: `${deck.title} (${targetLang})`,
                description: `Traduction de "${deck.title}" en ${targetLang}`,
                cards: translatedCards.map((c, i) => ({
                    ...(deck.cards![i] || {}), // Force unwrap as we checked length implicitly by mapping one-to-one or use fallback
                    id: Math.random().toString(36).substring(2, 9),
                    question: c.question,
                    answer: c.answer,
                    distractors: undefined, // dans l'ancienne langue
                    log: undefined,
                    reviewedAt: undefined,
                    dueDate: undefined,
                    interval: 0,
                    repetition: 0,
                    easeFactor: 2.5
                })),
                cardCount: translatedCards.length,
                mastery: 0
            };

            onTranslated(newDeck);
            onClose();

        } catch (error: any) {
            alert("Erreur de traduction : " + error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-md max-h-[90vh] shadow-2xl overflow-y-auto animate-in fade-in zoom-in duration-200">

                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white relative">
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors"
                    >
                        <X size={20} />
                    </button>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-white/20 rounded-xl">
                            <Languages size={24} />
                        </div>
                        <h2 className="text-xl font-bold">Traduire le Deck</h2>
                    </div>
                    <p className="text-blue-100 text-sm">
                        Créez automatiquement une version traduite de <b>{deck.title}</b>.
                    </p>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    <AiKeyPanel />
                    {(deck.cards?.length || 0) > 50 && (
                        <p className="text-sm text-gray-600 dark:text-gray-300">Seules les 50 premières cartes seront traduites.</p>
                    )}
                    <div>
                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                            Langue cible
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            {languages.map(lang => (
                                <button
                                    key={lang}
                                    onClick={() => setTargetLang(lang)}
                                    className={`p-3 rounded-xl text-sm font-medium border-2 transition-all flex items-center justify-between ${targetLang === lang
                                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                                        : 'border-transparent bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
                                        }`}
                                >
                                    {lang}
                                    {targetLang === lang && <Check size={16} />}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button
                        onClick={handleTranslate}
                        disabled={loading || !hasAi}
                        className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/30 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="animate-spin" />
                                <span>Traduction en cours...</span>
                            </>
                        ) : (
                            <>
                                <Languages size={20} />
                                <span>Traduire en {targetLang}</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};
