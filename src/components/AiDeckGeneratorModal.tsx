
import React, { useState } from 'react';
import { useDeckStore } from '../store/useDeckStore';
import { hasAiKey, useSettingsStore } from '../store/useSettingsStore';
import { X, Sparkles } from 'lucide-react';
import { AiKeyPanel } from './AiKeyPanel';
import { AiService } from '../services/AiService';

interface AiDeckGeneratorModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const AiDeckGeneratorModal: React.FC<AiDeckGeneratorModalProps> = ({ isOpen, onClose }) => {
    const { addDeck } = useDeckStore();
    const hasAi = useSettingsStore(hasAiKey);

    const [topic, setTopic] = useState('');
    const [count, setCount] = useState(10);
    const [isGenerating, setIsGenerating] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);

    if (!isOpen) return null;

    const addLog = (msg: string) => setLogs(prev => [...prev, msg]);

    const handleGenerate = async () => {
        if (!topic.trim()) return;

        setIsGenerating(true);
        setLogs([]);
        addLog(`>> Démarrage génération: "${topic}" (${count} cartes)...`);

        try {
            // Using the new AiService which uses the Dispatcher
            const result = await AiService.generateDeck(topic, count);

            addLog(`>> Deck généré: "${result.title}"`);
            addLog(`>> ${result.cards.length} cartes créées.`);

            addDeck({
                id: Math.random().toString(36).substr(2, 9),
                title: result.title,
                description: "Généré par IA",
                cardCount: result.cards.length,
                mastery: 0,
                tags: [],
                cards: result.cards
            });

            addLog(">> Sauvegarde terminée ! Vérifiez les faits importants : l'IA peut se tromper.");
            setTimeout(() => {
                onClose();
                setTopic('');
                setLogs([]);
            }, 1500);

        } catch (error: any) {
            addLog(`❌ ERREUR: ${error.message}`);
            console.error(error);
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-gray-100 dark:border-gray-700">

                {/* Header */}
                <div className="flex justify-between items-center p-4 border-b border-gray-100 dark:border-gray-700 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-800">
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-blue-500 rounded-lg text-white shadow-lg shadow-blue-500/30">
                            <Sparkles size={20} />
                        </div>
                        <h2 className="text-xl font-bold text-gray-800 dark:text-white">Générateur IA</h2>
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors text-gray-500 dark:text-gray-400">
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">

                    <AiKeyPanel />

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Sujet du Deck</label>
                        <input
                            type="text"
                            className="w-full p-3 border rounded-xl bg-gray-50 dark:bg-gray-900 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 outline-none transition-all dark:text-white"
                            placeholder="Ex: La Révolution Française, Verbes irréguliers Anglais..."
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            disabled={isGenerating}
                        />
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nombre de cartes</label>
                            <input
                                type="number"
                                min={5}
                                max={20}
                                className="w-full p-3 border rounded-xl bg-gray-50 dark:bg-gray-900 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 outline-none dark:text-white"
                                value={count}
                                onChange={(e) => setCount(Number(e.target.value))}
                                disabled={isGenerating}
                            />
                        </div>
                        <div className="flex-1 pt-6 text-xs text-gray-500">
                            L'IA générera aussi des distracteurs.
                        </div>
                    </div>

                    {/* Logs Area */}
                    <div className="bg-gray-900 text-green-400 p-4 rounded-xl font-mono text-xs h-32 overflow-y-auto shadow-inner">
                        {logs.map((log, i) => (
                            <div key={i} className="mb-1">{log}</div>
                        ))}
                        {isGenerating && (
                            <div className="flex gap-1 mt-2">
                                <span className="animate-bounce">.</span>
                                <span className="animate-bounce delay-100">.</span>
                                <span className="animate-bounce delay-200">.</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 shrink-0">
                    <button
                        onClick={handleGenerate}
                        disabled={isGenerating || !topic.trim() || !hasAi}
                        className={`w-full py-4 rounded-xl font-bold text-lg shadow-lg flex items-center justify-center gap-2 transition-all ${isGenerating || !topic.trim() || !hasAi
                            ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-not-allowed'
                            : 'bg-[#5865F2] hover:bg-[#4752C4] text-white hover:scale-[1.02] hover:shadow-xl active:scale-95'
                            }`}
                    >
                        {isGenerating ? (
                            <>
                                <Sparkles className="animate-spin" />
                                Génération en cours...
                            </>
                        ) : (
                            <>
                                <Sparkles />
                                Générer le Deck
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};
