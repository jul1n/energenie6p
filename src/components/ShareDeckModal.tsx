
import React, { useState } from 'react';
import { X, Share2, Link, Download, Globe, Smartphone, Copy, Check } from 'lucide-react';
import { Deck } from '../store/useDeckStore';
import { ShareService } from '../services/shareService';
import { withoutProgress } from '../core/backup';
import { downloadFile } from '../services/backupService';
import { useAuthStore } from '../store/useAuthStore';
import { useOnlineStore } from '../store/useOnlineStore';
import { OfflineNotice } from './OfflineNotice';

interface ShareDeckModalProps {
    deck: Deck;
    onClose: () => void;
}

export const ShareDeckModal: React.FC<ShareDeckModalProps> = ({ deck, onClose }) => {
    const [mode, setMode] = useState<'menu' | 'link_ready'>('menu');
    const [isLoading, setIsLoading] = useState(false);
    const [generatedLink, setGeneratedLink] = useState('');
    const [hasCopied, setHasCopied] = useState(false);

    const online = useOnlineStore(s => s.status === 'available');

    // Get username or default
    const authorName = useAuthStore.getState().user?.username || "Anonyme";

    // 1. Share as File (Native)
    const handleShareFile = async () => {
        try {
            const jsonContent = JSON.stringify(withoutProgress(deck), null, 2);
            const blob = new Blob([jsonContent], { type: 'application/json' });
            const file = new File([blob], `${deck.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`, { type: 'application/json' });
            if (!navigator.canShare?.({ files: [file] })) {
                downloadFile(jsonContent, 'application/json', file.name);
                onClose();
                return;
            }

            await navigator.share({
                files: [file],
                title: deck.title,
                text: `Voici mon deck "${deck.title}" pour EnerGénie !`,
            });
            onClose();
        } catch (err) {
            console.error(err);
        }
    };

    // 2. Generate Link
    const handleGenerateLink = async () => {
        setIsLoading(true);
        try {
            const shareId = await ShareService.shareDeck(deck, authorName);
            if (shareId) {
                // Construct URL (assuming current host + query param)
                const url = `${window.location.origin}${window.location.pathname}?shareId=${shareId}`;
                setGeneratedLink(url);
                setMode('link_ready');
            }
        } catch (err: any) {
            alert("Erreur lors de la création du lien: " + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    // 3. Native Social Share (Text + Link)
    const handleNativeLinkShare = async () => {
        if (navigator.share) {
            await navigator.share({
                title: deck.title,
                text: `J'ai créé un deck génial sur "${deck.title}" ! Télécharge le ici :`,
                url: generatedLink
            });
        } else {
            handleCopyLink();
        }
    };

    const handleCopyLink = () => {
        navigator.clipboard.writeText(generatedLink);
        setHasCopied(true);
        setTimeout(() => setHasCopied(false), 2000);
    };

    const handleWhatsApp = () => {
        const text = encodeURIComponent(`Salut ! Regarde ce deck "${deck.title}" : ${generatedLink}`);
        window.open(`https://wa.me/?text=${text}`, '_blank');
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" onClick={onClose}>
            <div className="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div className="bg-gradient-to-r from-blue-500 to-cyan-500 p-6 text-white relative">
                    <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <Share2 />
                        Partager le Deck
                    </h2>
                    <p className="opacity-90 text-sm mt-1">{deck.title}</p>
                </div>

                <div className="p-6 space-y-4">

                    {mode === 'menu' && (
                        <>
                            <OfflineNotice>Le lien et la Communauté sont indisponibles. Vous pouvez envoyer le fichier.</OfflineNotice>

                            {online && <button onClick={handleGenerateLink} disabled={isLoading} className="w-full flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700/50 hover:bg-blue-50 dark:hover:bg-blue-900/20 border border-gray-100 dark:border-gray-700 rounded-2xl transition-all group">
                                <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 flex items-center justify-center group-hover:scale-110 transition-transform">
                                    {isLoading ? <span className="animate-spin">⌛</span> : <Link size={24} />}
                                </div>
                                <div className="text-left">
                                    <div className="font-bold text-gray-800 dark:text-white">Créer un lien magique</div>
                                    <div className="text-xs text-gray-500">Visible aussi par tous dans Communauté, avec votre pseudo</div>
                                </div>
                            </button>}

                            <button onClick={handleShareFile} className="w-full flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700/50 hover:bg-green-50 dark:hover:bg-green-900/20 border border-gray-100 dark:border-gray-700 rounded-2xl transition-all group">
                                <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-300 flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Download size={24} />
                                </div>
                                <div className="text-left">
                                    <div className="font-bold text-gray-800 dark:text-white">Envoyer le fichier</div>
                                    <div className="text-xs text-gray-500">Les cartes, sans votre progression</div>
                                </div>
                            </button>

                            {/* Même table que le lien : le paquet apparaît dans Communauté */}
                            {online && <button onClick={handleGenerateLink} className="w-full flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700/50 hover:bg-purple-50 dark:hover:bg-purple-900/20 border border-gray-100 dark:border-gray-700 rounded-2xl transition-all group">
                                <div className="w-12 h-12 rounded-full bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300 flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Globe size={24} />
                                </div>
                                <div className="text-left">
                                    <div className="font-bold text-gray-800 dark:text-white">Publier sur le Store</div>
                                    <div className="text-xs text-gray-500">Rendre accessible à la communauté</div>
                                </div>
                            </button>}
                        </>
                    )}

                    {mode === 'link_ready' && (
                        <div className="animate-fade-in space-y-6 text-center">
                            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto text-3xl mb-2">
                                🔗
                            </div>
                            <h3 className="font-bold text-gray-800 dark:text-white text-lg">Lien Magique créé !</h3>

                            {/* Link Box */}
                            <div className="bg-gray-100 dark:bg-gray-900 p-3 rounded-xl flex items-center gap-2 border border-gray-200 dark:border-gray-700">
                                <input
                                    readOnly
                                    value={generatedLink}
                                    className="bg-transparent w-full text-xs text-gray-600 dark:text-gray-300 outline-none"
                                />
                                <button onClick={handleCopyLink} className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:scale-105 transition-transform">
                                    {hasCopied ? <Check size={16} className="text-green-500" /> : <Copy size={16} className="text-gray-500" />}
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <button onClick={handleNativeLinkShare} className="flex flex-col items-center justify-center gap-2 p-4 bg-blue-50 text-blue-700 rounded-xl hover:bg-blue-100 transition-colors font-bold text-sm">
                                    <Smartphone size={24} />
                                    Partage Mobile
                                </button>
                                <button onClick={handleWhatsApp} className="flex flex-col items-center justify-center gap-2 p-4 bg-green-50 text-green-700 rounded-xl hover:bg-green-100 transition-colors font-bold text-sm">
                                    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
                                    WhatsApp
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
