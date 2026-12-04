import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, Loader2, Save } from 'lucide-react';
import { extractTextFromPdf } from '../services/pdf-service';
import { generateFlashcardsFromText, GeneratedCard } from '../services/llm-service';
import { useDeckStore, Card } from '../store/useDeckStore';


import { useSettingsStore } from '../store/useSettingsStore';

interface PdfImportScreenProps {
    onBack: () => void;
    onComplete: (deckId: string) => void;
    embedded?: boolean;
}

export const PdfImportScreen: React.FC<PdfImportScreenProps> = ({ onBack, onComplete, embedded = false }) => {
    const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Upload, 2: Processing, 3: Review
    const [file, setFile] = useState<File | null>(null);
    const [isExtracting, setIsExtracting] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedCards, setGeneratedCards] = useState<GeneratedCard[]>([]);

    // Use key from store
    const { geminiApiKey } = useSettingsStore();
    // Fallback if store is empty (should not happen with default, but good for safety)
    const apiKey = geminiApiKey || '';
    const [cardCount, setCardCount] = useState(20);

    // Form for new deck
    const [deckTitle, setDeckTitle] = useState('');
    const [deckDescription, setDeckDescription] = useState('');

    const [currentFunMessage, setCurrentFunMessage] = useState("Initialisation...");

    const funMessages = [
        "Négociation avec les électrons...",
        "Préparation du café pour l'IA...",
        "Décodage de la matrice...",
        "Entraînement des hamsters...",
        "Lecture à la vitesse de la lumière...",
        "Consultation de l'Oracle...",
        "Polissage des pixels...",
        "Surtension cognitive en cours...",
    ];

    useEffect(() => {
        if (isGenerating) {
            let i = 0;
            const interval = setInterval(() => {
                setCurrentFunMessage(funMessages[i % funMessages.length]);
                i++;
            }, 2500); // Change every 2.5s
            return () => clearInterval(interval);
        }
    }, [isGenerating]);

    const { addDeck } = useDeckStore();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const selectedFile = e.target.files[0];
            setFile(selectedFile);
            setDeckTitle(selectedFile.name.replace('.pdf', '')); // Default title
            setDeckDescription(`Flashcards generated from ${selectedFile.name}`);

            // Auto start extraction? Let's wait for user confirmation or just do it.
            // Let's do it immediately for better UX
            processFile(selectedFile);
        }
    };

    const processFile = async (f: File) => {
        try {
            setStep(2);
            setIsExtracting(true);
            const text = await extractTextFromPdf(f);
            setIsExtracting(false);

            setIsGenerating(true);
            // Pass API key here
            const cards = await generateFlashcardsFromText(text, apiKey, cardCount);
            setGeneratedCards(cards);
            setIsGenerating(false);

            setStep(3);
        } catch (error: any) {
            console.error(error);
            const errorMessage = error?.message || "Erreur inconnue";
            alert(`Erreur Gemini: ${errorMessage}\n\nVérifiez:\n1. Que la clé API est valide\n2. Que l'API "Generative Language API" est activée sur Google Cloud Console\n3. Qu'il n'y a pas de restrictions d'IP/Referer bloquantes`);
            setStep(1);
            setIsExtracting(false);
            setIsGenerating(false);
        }
    };

    const handleSave = () => {
        if (!deckTitle) return;

        const newDeckId = Math.random().toString(36).substring(2, 9);

        const newCards: Card[] = generatedCards.map((c, idx) => ({
            id: `${newDeckId}-c${idx}`,
            question: c.question,
            answer: c.answer,
            tag: c.tag,
            interval: 0,
            repetition: 0,
            easeFactor: 2.5,
        }));

        addDeck({
            id: newDeckId,
            title: deckTitle,
            description: deckDescription,
            cardCount: newCards.length,
            mastery: 0,
            tags: ['#Imported'],
            cards: newCards
        });

        onComplete(newDeckId);
    };

    return (
        <div className={`min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col ${embedded ? '!min-h-0 !bg-transparent' : ''}`}>
            {!embedded && (
                <header className="bg-white dark:bg-gray-800 px-6 py-4 shadow-sm flex items-center gap-4 sticky top-0 z-10">
                    <button onClick={onBack} className="text-gray-400 hover:text-gray-800 dark:hover:text-white transition-colors">← Retour</button>
                    <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <FileText className="text-blue-500" />
                        Import PDF / Texte
                    </h1>
                </header>
            )}

            <main className={`${embedded ? 'p-0' : 'p-6 max-w-4xl mx-auto w-full'} flex flex-col`}>

                {/* Steps Indicator */}
                <div className="flex justify-center mb-8 gap-4">
                    {[1, 2, 3].map(s => (
                        <div key={s} className={`h-2 w-16 rounded-full transition-all ${step >= s ? 'bg-primary' : 'bg-gray-200'}`} />
                    ))}
                </div>

                {step === 1 && (
                    <div className="flex flex-col gap-4 h-full">
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                            <label className="block text-sm font-bold text-gray-700 mb-1">Nombre de cartes: {cardCount}</label>
                            <input
                                type="range"
                                min="5"
                                max="100"
                                step="5"
                                value={cardCount}
                                onChange={(e) => setCardCount(parseInt(e.target.value))}
                                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary"
                            />
                            <div className="flex justify-between text-xs text-gray-400 mt-1">
                                <span>5</span>
                                <span>100</span>
                            </div>
                        </div>

                        {/* Hidden API Key Input if hardcoded, or expose if needed. User asked to "not ask for key". */}
                        {/* We set a default key in state initialization or hardcode it in service call. */}
                        {/* For safety, let's keep the input but pre-fill it if we have it, or hide it. */}
                        {/* User said: "il faut aussi que l'on demande pas la clé api qu'elle soit enregistrée pour tous les utilisateurs" */}
                        {/* We will hide this section if we set a default key constant */}

                        {/* 
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                            <label className="block text-sm font-bold text-gray-700 mb-1">Clé API Gemini (Optionnel)</label>
                            <input ... />
                        </div>
                        */}
                        {/* HIdden for now as per request. Ideally we inject it from env or constant. */}

                        <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-3xl p-10 bg-white hover:border-primary transition-colors cursor-pointer"
                            onClick={() => fileInputRef.current?.click()}>
                            <input
                                type="file"
                                accept=".pdf"
                                className="hidden"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                            />
                            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
                                <Upload className="text-primary" size={40} />
                            </div>
                            <h2 className="text-xl font-bold text-gray-800 mb-2">Dépose ton PDF ici</h2>
                            <p className="text-gray-400">ou clique pour parcourir</p>
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="flex-1 flex flex-col items-center justify-center text-center">
                        <div className="relative">
                            <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
                            <div className="relative w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-lg mb-8">
                                <Loader2 className="animate-spin text-primary" size={48} />
                            </div>
                        </div>

                        <h2 className="text-2xl font-bold text-gray-800 mb-2">
                            {isExtracting ? "Lecture du document..." : currentFunMessage}
                        </h2>
                        <p className="text-gray-500 max-w-sm">
                            Analyse de <b>{file?.name}</b> en cours...
                        </p>
                    </div>
                )}

                {step === 3 && (
                    <div className="flex-1 flex flex-col h-full">
                        <div className="bg-white p-6 rounded-2xl shadow-sm mb-6 space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Nom du paquet</label>
                                <input
                                    value={deckTitle}
                                    onChange={(e) => setDeckTitle(e.target.value)}
                                    className="w-full px-4 py-2 border rounded-xl focus:border-primary outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Description</label>
                                <input
                                    value={deckDescription}
                                    onChange={(e) => setDeckDescription(e.target.value)}
                                    className="w-full px-4 py-2 border rounded-xl focus:border-primary outline-none"
                                />
                            </div>
                        </div>

                        <h3 className="font-bold text-gray-600 mb-3 ml-1">{generatedCards.length} Cartes Générées</h3>

                        <div className="space-y-3 mb-8">
                            {generatedCards.map((card, idx) => (
                                <div key={idx} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="text-xs font-bold bg-gray-100 text-gray-500 px-2 py-0.5 rounded">
                                            {card.tag || 'Général'}
                                        </span>
                                    </div>
                                    <p className="font-bold text-gray-800 mb-1">{card.question}</p>
                                    <p className="text-gray-600 text-sm border-t pt-2 mt-2">{card.answer}</p>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={handleSave}
                            className="bg-primary text-white font-bold py-4 rounded-xl shadow-lg shadow-primary/30 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all sticky bottom-6"
                        >
                            <Save size={20} />
                            Sauvegarder le Paquet
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
}
