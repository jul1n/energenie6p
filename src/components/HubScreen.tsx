import React, { useState } from 'react';
import { useDeckStore, Deck } from '../store/useDeckStore';
import { ShareService } from '../services/shareService';
import { Download, Upload, Star, Loader2, Brain, FileText, FileUp, Globe } from 'lucide-react';

import { AiDeckGeneratorModal } from './AiDeckGeneratorModal';
import { PdfImportScreen } from './PdfImportScreen';

// We import the logic for reading files internally or we pass it as props?
// Ideally self-contained here to clean up App.tsx.
import { AnkiImportService } from '../services/ankiImportService';
import { importBackup } from '../services/backupService';
import { isBackup, readDeck, withoutProgress } from '../core/backup';
import { parseCsv } from '../core/csv';
import { useOnlineStore } from '../store/useOnlineStore';
import { OfflineNotice } from './OfflineNotice';

interface HubScreenProps {
    onBack: () => void;
    onDeckAdded: () => void; // Callback to switch view or just notify
}

type Tab = 'community' | 'ai' | 'pdf' | 'import';

export const HubScreen: React.FC<HubScreenProps> = ({ onBack, onDeckAdded }) => {
    const { addDeck } = useDeckStore();
    const online = useOnlineStore(s => s.status === 'available');
    const [chosenTab, setActiveTab] = useState<Tab>(online ? 'community' : 'import');
    // La Communauté n'existe que si le service en ligne répond.
    const activeTab = chosenTab === 'community' && !online ? 'import' : chosenTab;
    const [storeDecks, setStoreDecks] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(false);

    // AI Modal State (we might embed it or just open it)
    const [showAiModal, setShowAiModal] = useState(false);

    // Fetch Public Decks (Only if on community tab)
    React.useEffect(() => {
        if (activeTab === 'community' && storeDecks.length === 0) {
            loadDecks();
        }
    }, [activeTab]);

    const loadDecks = async () => {
        setLoading(true);
        setLoadError(false);
        try {
            const data = await ShareService.getPublicDecks();
            setStoreDecks(data);
        } catch (err) {
            console.error(err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = (publicDeck: any) => {
        try {
            const content = typeof publicDeck.content === 'string' ? JSON.parse(publicDeck.content) : publicDeck.content;
            const deck = readDeck({
                ...content,
                id: Math.random().toString(36).substring(2, 9),
                title: publicDeck.title,
                description: publicDeck.description || content.description
            });
            if (!deck) throw new Error('Paquet illisible');
            const newDeck = withoutProgress(deck);
            addDeck(newDeck);
            alert(`Le paquet "${newDeck.title}" a été ajouté à votre collection !`);
            onDeckAdded();
        } catch (e) {
            console.error("Error importing deck", e);
            alert("Erreur lors de l'import du paquet.");
        }
    };

    // --- FILE IMPORT LOGIC (Moved from App.tsx) ---
    const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        const fileName = file.name.toLowerCase();

        // ANKI
        if (fileName.endsWith('.apkg')) {
            try {
                const result = await AnkiImportService.importApkg(file);
                if (result.cards.length === 0) {
                    alert('Aucune carte trouvée.');
                    return;
                }
                const newDeck: Deck = {
                    id: Math.random().toString(36).substring(2, 9),
                    title: result.title || "Deck Anki",
                    description: "Importé depuis Anki",
                    cardCount: result.cards.length,
                    mastery: 0,
                    tags: ['anki', ...new Set(result.cards.flatMap(c => c.tags))],
                    cards: result.cards.map(c => ({
                        id: c.id,
                        question: c.question,
                        answer: c.answer,
                        interval: 0,
                        repetition: 0,
                        easeFactor: 2.5,
                        tag: c.tags[0]
                    }))
                };
                addDeck(newDeck);
                alert(`Import réussi : ${result.cards.length} cartes ajoutées.`);
                onDeckAdded();
            } catch (err: any) {
                alert("Erreur Anki : " + err.message);
            }
            return;
        }

        // JSON/CSV
        const newId = Math.random().toString(36).substring(2, 9);
        try {
            const content = await file.text();
            if (fileName.endsWith('.csv')) {
                const cards = parseCsv(content);
                if (cards.length === 0) throw new Error("aucune carte trouvée. Il faut deux colonnes : question et réponse.");
                addDeck({
                    id: newId,
                    title: file.name.replace(/\.csv$/i, ''),
                    description: `Importé depuis ${file.name}`,
                    cardCount: cards.length,
                    mastery: 0,
                    tags: [],
                    cards: cards.map((c, i) => ({ ...c, id: `${newId}-c${i}`, interval: 0, repetition: 0, easeFactor: 2.5 }))
                });
                alert(`Import réussi : ${cards.length} cartes ajoutées.`);
                onDeckAdded();
                return;
            }

            let parsed: any;
            try {
                parsed = JSON.parse(content);
            } catch {
                throw new Error("ce fichier est abîmé ou n'est pas du JSON.");
            }
            if (isBackup(parsed)) {
                const message = importBackup(content);
                if (!message) return;
                alert(message);
                onDeckAdded();
                return;
            }
            const deck = readDeck({ ...parsed, id: newId });
            if (!deck?.cards?.length) throw new Error("ce fichier ne contient pas de paquet.");
            addDeck(deck);
            alert("Deck importé !");
            onDeckAdded();
        } catch (err: any) {
            alert("Import impossible : " + err.message);
        }
    };


    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors">
            {/* HEADER */}
            <header className="bg-white dark:bg-gray-800 px-6 py-4 shadow-sm flex items-center gap-4 sticky top-0 z-10">
                <button onClick={onBack} className="text-gray-400 hover:text-gray-800 dark:hover:text-white transition-colors">← Retour</button>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <Star className="text-yellow-400 fill-current" />
                    Bibliothèque & Contenu
                </h1>
            </header>

            <main className="flex-1 max-w-5xl mx-auto w-full p-4 md:p-6 flex flex-col md:flex-row gap-6">

                {/* SIDEBAR TABS */}
                <div className="w-full md:w-64 flex flex-col gap-2 shrink-0">
                    {online && (
                        <TabButton
                            active={activeTab === 'community'}
                            onClick={() => setActiveTab('community')}
                            icon={<Globe size={20} />}
                            label="Communauté"
                            desc="Decks partagés"
                        />
                    )}
                    <TabButton
                        active={activeTab === 'ai'}
                        onClick={() => setActiveTab('ai')}
                        icon={<Brain size={20} />}
                        label="Générateur IA"
                        desc="À partir d'un sujet"
                    />
                    <TabButton
                        active={activeTab === 'pdf'}
                        onClick={() => setActiveTab('pdf')}
                        icon={<FileText size={20} />}
                        label="Import PDF/Texte"
                        desc="Depuis vos cours"
                    />
                    <TabButton
                        active={activeTab === 'import'}
                        onClick={() => setActiveTab('import')}
                        icon={<FileUp size={20} />}
                        label="Import Fichier"
                        desc="Sauvegarde, Anki, JSON, CSV"
                    />
                    <OfflineNotice>La Communauté est indisponible. Tout le reste de cette page fonctionne.</OfflineNotice>
                </div>

                {/* CONTENT AREA */}
                <div className="flex-1 bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-sm min-h-[500px]">

                    {activeTab === 'community' && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center">
                                <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Store Communautaire</h2>
                                <button onClick={loadDecks} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full">
                                    <Loader2 className={`text-primary ${loading ? 'animate-spin' : ''}`} size={20} />
                                </button>
                            </div>

                            {loadError ? (
                                <p role="alert" className="text-red-700 dark:text-red-300">Les paquets partagés n'ont pas pu être chargés.</p>
                            ) : storeDecks.length === 0 && !loading ? (
                                <p className="text-gray-500">Aucun deck public disponible.</p>
                            ) : (
                                <div className="grid grid-cols-1 gap-4">
                                    {storeDecks.map(deck => (
                                        <div key={deck.id} className="border border-gray-100 dark:border-gray-700 p-4 rounded-xl hover:shadow-md transition-all flex justify-between items-center bg-gray-50 dark:bg-gray-900/50">
                                            <div>
                                                <h3 className="font-bold text-gray-900 dark:text-white">{deck.title}</h3>
                                                <p className="text-sm text-gray-500">{deck.description}</p>
                                                <div className="text-xs text-gray-400 mt-1 flex gap-2">
                                                    <span>{deck.content?.cardCount || 0} cartes</span>
                                                    <span>• Par {deck.author_name || 'Anonyme'}</span>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleDownload(deck)}
                                                className="bg-white dark:bg-gray-800 text-indigo-600 p-2 rounded-lg shadow-sm border border-indigo-100 hover:scale-105 transition-transform"
                                            >
                                                <Download size={20} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'ai' && (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                            <div className="w-20 h-20 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mb-4">
                                <Brain size={40} className="text-purple-600 dark:text-purple-400" />
                            </div>
                            <h2 className="text-2xl font-bold">Générateur IA</h2>
                            <p className="text-gray-500 max-w-md">
                                L'IA propose des cartes à partir d'un sujet. Il faut votre propre clé Gemini ou Groq. Relisez les cartes : elle peut se tromper.
                            </p>
                            <button
                                onClick={() => setShowAiModal(true)}
                                className="bg-purple-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-purple-700 transition-colors shadow-lg shadow-purple-200 dark:shadow-none"
                            >
                                Ouvrir le Générateur
                            </button>
                            {/* We keep the modal mounted but hidden usually, or mount it conditionally */}
                            {showAiModal && <AiDeckGeneratorModal isOpen={true} onClose={() => setShowAiModal(false)} />}
                        </div>
                    )}

                    {activeTab === 'pdf' && (
                        // We embed the content of PdfImportScreen here directly?
                        // Or we simpler render it. PdfImportScreen takes onBack.
                        // We can wrap it to fit in the container.
                        <div className="h-full">
                            <PdfImportScreen
                                onBack={() => { }}
                                embedded={true}
                                onComplete={() => {
                                    alert("Deck créé avec succès !");
                                    onDeckAdded();
                                }}
                            />
                        </div>
                    )}

                    {activeTab === 'import' && (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
                            <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4">
                                <FileUp size={40} className="text-blue-600 dark:text-blue-400" />
                            </div>
                            <h2 className="text-2xl font-bold">Importer un Fichier</h2>
                            <p className="text-gray-500 max-w-md">
                                Sauvegarde complète ou paquet JSON (.json), Anki (.apkg), tableau CSV à deux colonnes : question et réponse.
                            </p>

                            <label className="cursor-pointer bg-white border-2 border-dashed border-gray-300 dark:border-gray-700 dark:bg-gray-800 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-gray-700 transition-all rounded-2xl p-8 w-full max-w-md flex flex-col items-center gap-4 group">
                                <Upload className="text-gray-400 group-hover:text-blue-500 transition-colors" size={32} />
                                <span className="text-gray-600 dark:text-gray-300 font-medium group-hover:text-blue-600">
                                    Cliquez pour choisir un fichier
                                </span>
                                <input type="file" className="sr-only" accept=".json,.apkg,.csv" onChange={handleFileImport} />
                                <span className="text-xs text-gray-400">Max 50MB via navigateur</span>
                            </label>
                        </div>
                    )}
                </div>

            </main>
        </div>
    );
};

const TabButton = ({ active, onClick, icon, label, desc }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string, desc: string }) => (
    <button
        onClick={onClick}
        className={`w-full text-left p-4 rounded-xl transition-all flex items-center gap-4 ${active
            ? 'bg-white dark:bg-gray-800 shadow-md ring-1 ring-black/5 dark:ring-white/10'
            : 'hover:bg-gray-100 dark:hover:bg-gray-800/50 text-gray-500 dark:text-gray-400'
            }`}
    >
        <div className={`${active ? 'text-primary' : 'text-gray-400'}`}>
            {icon}
        </div>
        <div>
            <div className={`font-bold ${active ? 'text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400'}`}>
                {label}
            </div>
            <div className="text-xs text-gray-400">
                {desc}
            </div>
        </div>
    </button>
);
