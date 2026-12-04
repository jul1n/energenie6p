
import React, { useEffect, useState } from 'react';
import { useDeckStore, Deck } from '../store/useDeckStore';
import { ShareService } from '../services/shareService';
import { Download, Upload, Star, User, Loader2 } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

interface StoreScreenProps {
    onBack: () => void;
}

export const StoreScreen: React.FC<StoreScreenProps> = ({ onBack }) => {
    const { addDeck, decks } = useDeckStore();
    const [storeDecks, setStoreDecks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch Public Decks
    useEffect(() => {
        const loadDecks = async () => {
            setLoading(true);
            try {
                const data = await ShareService.getPublicDecks();
                setStoreDecks(data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        loadDecks();
    }, []);

    const handleDownload = (publicDeck: any) => {
        // publicDeck.content is the Deck object stored in JSONB
        // We ensure a new ID to avoid conflicts
        try {
            const content = typeof publicDeck.content === 'string' ? JSON.parse(publicDeck.content) : publicDeck.content;

            const newDeck: Deck = {
                ...content,
                id: Math.random().toString(36).substring(2, 9),
                title: publicDeck.title, // Use title from DB in case override
                description: publicDeck.description || content.description,
                cardCount: content.cards?.length || 0,
                mastery: 0
            };

            addDeck(newDeck);
            alert(`Le paquet "${newDeck.title}" a été ajouté à votre collection !`);
        } catch (e) {
            console.error("Error importing deck", e);
            alert("Erreur lors de l'import du paquet.");
        }
    };

    const [showPublishModal, setShowPublishModal] = useState(false);
    const [publishingId, setPublishingId] = useState<string | null>(null);

    const handlePublishClick = () => {
        if (!useAuthStore.getState().user) {
            alert("Vous devez être connecté pour publier.");
            return;
        }
        setShowPublishModal(true);
    };

    const confirmPublish = async (deck: Deck) => {
        if (!confirm(`Publier "${deck.title}" sur le Store ?\nIl sera visible par tout le monde.`)) return;

        setPublishingId(deck.id);
        try {
            const user = useAuthStore.getState().user;
            await ShareService.publishToStore(deck, user?.username || 'Anonyme');
            alert("Félicitations ! Votre deck est en ligne. 🚀");
            setShowPublishModal(false);
            // Refresh store list
            const data = await ShareService.getPublicDecks();
            setStoreDecks(data);
        } catch (e) {
            console.error(e);
            alert("Erreur lors de la publication.");
        } finally {
            setPublishingId(null);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors">
            <header className="bg-white dark:bg-gray-800 px-6 py-4 shadow-sm flex items-center gap-4 sticky top-0 z-10">
                <button onClick={onBack} className="text-gray-400 hover:text-gray-800 dark:hover:text-white transition-colors">← Retour</button>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <Star className="text-yellow-400 fill-current" />
                    Community Store
                </h1>
            </header>

            <main className="p-6 max-w-4xl mx-auto w-full space-y-8">

                {/* HERO BANNER */}
                <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-3xl p-8 text-white shadow-lg relative overflow-hidden">
                    <div className="relative z-10">
                        <h2 className="text-3xl font-bold mb-2">Partagez votre savoir !</h2>
                        <p className="text-indigo-100 mb-6 max-w-lg">
                            Téléchargez des paquets créés par la communauté ou proposez les vôtres pour aider des milliers d'étudiants.
                        </p>
                        <button
                            onClick={handlePublishClick}
                            className="bg-white text-indigo-600 px-6 py-3 rounded-xl font-bold hover:bg-indigo-50 transition-colors shadow-md flex items-center gap-2"
                        >
                            <Upload size={20} />
                            Publier un Deck
                        </button>
                    </div>
                    {/* Decor */}
                    <div className="absolute right-0 top-0 opacity-10 transform translate-x-12 -translate-y-12">
                        <Star size={200} />
                    </div>
                </div>

                {/* LIST */}
                <div>
                    <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Derniers ajouts</h3>

                    {loading ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="animate-spin text-primary" size={40} />
                        </div>
                    ) : storeDecks.length === 0 ? (
                        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
                            <p className="text-gray-400">Aucun deck public pour le moment.</p>
                            <p className="text-sm text-gray-500 mt-2">Soyez le premier à partager !</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {storeDecks.map(deck => {
                                const isDownloaded = decks.some(d => d.title === deck.title);
                                return (
                                    <div key={deck.id} className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col justify-between hover:shadow-md transition-all">
                                        <div>
                                            <div className="flex justify-between items-start mb-2">
                                                <span className="bg-indigo-50 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-200 px-2 py-1 rounded text-xs font-bold">
                                                    {deck.content?.tags?.[0] || 'Général'}
                                                </span>
                                                <div className="flex items-center gap-1 text-gray-400 text-xs">
                                                    <User size={12} />
                                                    {deck.author_name || 'Anonyme'}
                                                </div>
                                            </div>
                                            <h4 className="text-lg font-bold text-gray-900 dark:text-white mb-1">{deck.title}</h4>
                                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 line-clamp-2">{deck.description}</p>
                                        </div>

                                        <div className="flex items-center justify-between border-t border-gray-100 dark:border-gray-700 pt-4 mt-2">
                                            <div className="text-xs font-bold text-gray-400">
                                                {deck.content?.cardCount || 0} cartes
                                            </div>
                                            <div className="flex gap-2">
                                                <span className="text-xs text-gray-300 flex items-center gap-1">
                                                    ⬇️ {deck.downloads || 0}
                                                </span>
                                                <button
                                                    onClick={() => handleDownload(deck)}
                                                    disabled={isDownloaded}
                                                    className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-2 transition-colors ${isDownloaded
                                                        ? 'bg-green-50 text-green-600 cursor-default'
                                                        : 'bg-gray-900 dark:bg-white text-white dark:text-black hover:bg-gray-700 dark:hover:bg-gray-200'
                                                        }`}
                                                >
                                                    {isDownloaded ? (
                                                        <>Reçu</>
                                                    ) : (
                                                        <>
                                                            <Download size={14} />
                                                            Obtenir
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

            </main>

            {/* PUBLISH MODAL */}
            {showPublishModal && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[80vh] flex flex-col">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-bold">Choisir un deck à publier</h3>
                            <button onClick={() => setShowPublishModal(false)} className="bg-gray-100 p-2 rounded-full hover:bg-gray-200">
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2">
                            {decks.map(deck => (
                                <button
                                    key={deck.id}
                                    onClick={() => confirmPublish(deck)}
                                    disabled={!!publishingId}
                                    className="w-full text-left p-4 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:border-indigo-200 transition-all group"
                                >
                                    <div className="flex justify-between items-center">
                                        <span className="font-bold text-gray-800 dark:text-white">{deck.title}</span>
                                        {publishingId === deck.id ? (
                                            <Loader2 className="animate-spin text-indigo-600" size={16} />
                                        ) : (
                                            <Upload className="text-gray-300 group-hover:text-indigo-600" size={16} />
                                        )}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-1">
                                        {deck.cardCount} cartes • {deck.tags.join(', ')}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
