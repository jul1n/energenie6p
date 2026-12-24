
import React, { useState } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { useDeckStore, Deck } from './store/useDeckStore';
import { useSettingsStore } from './store/useSettingsStore';
import { useCloudStore } from './store/useCloudStore';
import { useOnlineStore, watchOnline } from './store/useOnlineStore';
import { useTranslation } from './i18n/translations';
import { HubScreen } from './components/HubScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { PdfImportScreen } from './components/PdfImportScreen';
import { EditDeckScreen } from './components/EditDeckScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { QuizScreen } from './components/QuizScreen';

import { ProfileModal } from './components/ProfileModal';

import { LevelLadderModal } from './components/LevelLadderModal';
import { AiDeckGeneratorModal } from './components/AiDeckGeneratorModal';
import { ShareDeckModal } from './components/ShareDeckModal';
import { ShareService } from './services/shareService';
import { TranslateDeckModal } from './components/TranslateDeckModal';
import { NotificationModal } from './components/NotificationModal';
import { OfflineNotice } from './components/OfflineNotice';
import { InstallPWAButton } from './components/InstallPWAButton';
import { Zap, Plus, LogOut, Bell, Settings, Sun, Moon, Loader2, Share2, Languages, Download, Pencil, Trash2, Brain, MoreVertical, Flame, Siren, Play } from 'lucide-react';



type ViewState = 'login' | 'dashboard' | 'review' | 'quiz' | 'import-pdf' | 'edit-deck' | 'notification-manager' | 'settings' | 'store';
type ReviewMode = 'standard' | 'difficult' | 'cramming';

function App() {
    const { user, logout } = useAuthStore();
    const { decks, addDeck, deleteDeck } = useDeckStore();
    const { darkMode, language, setValues } = useSettingsStore();
    const t = useTranslation(language);

    // Apply Dark Mode
    React.useEffect(() => {
        if (darkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [darkMode]);

    // PWA Badging API
    React.useEffect(() => {
        if ('setAppBadge' in navigator && decks) {
            const count = decks.reduce((acc, d) => acc + (d.cardCount || 0), 0);
            navigator.setAppBadge(count).catch(e => console.error(e));
        }
    }, [decks]);

    // Comptes, sauvegarde, partage et Communauté dépendent du service en ligne
    const onlineStatus = useOnlineStore(s => s.status);
    React.useEffect(() => watchOnline(), []);

    React.useEffect(() => {
        if (onlineStatus === 'available') useAuthStore.getState().checkSession();
    }, [onlineStatus]);

    // [NEW] Auto-Sync : à la connexion, toutes les 2 minutes et en quittant la page. Fusionne avant d'envoyer.
    const accountId = user && !user.isGuest ? user.id : null;
    React.useEffect(() => {
        if (!accountId || onlineStatus !== 'available') return;

        const sync = () => { void useCloudStore.getState().uploadData(true); };
        const onHidden = () => { if (document.visibilityState === 'hidden') sync(); };
        sync();
        const interval = setInterval(sync, 2 * 60 * 1000); // 2 minutes
        document.addEventListener('visibilitychange', onHidden);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', onHidden);
        };
    }, [accountId, onlineStatus]);

    // [NEW] Deep Link Handling (Shared Decks)
    React.useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const shareId = params.get('shareId');

        // Le lien reste dans l'adresse : il s'ouvrira si le service en ligne revient.
        if (shareId && onlineStatus === 'unavailable') {
            alert("Ce paquet partagé ne peut pas être ouvert : le service en ligne ne répond pas. Gardez le lien et réessayez plus tard.");
        } else if (shareId && onlineStatus === 'available') {
            const fetchSharedDeck = async () => {
                // Clear param to avoid re-triggering
                window.history.replaceState({}, document.title, window.location.pathname);

                if (confirm("Un deck partagé a été détecté. Voulez-vous l'importer ?")) {
                    try {
                        const deck = await ShareService.getSharedDeck(shareId);
                        if (deck) {
                            // Ensure unique ID to avoid collision
                            addDeck({ ...deck, id: Math.random().toString(36).substring(2, 9), title: `${deck.title} (Partagé)` });
                            alert(`Deck "${deck.title}" importé avec succès !`);
                        } else {
                            alert("Impossible de récupérer ce deck. Il n'existe peut-être plus.");
                        }
                    } catch (err) {
                        console.error("Error importing shared deck:", err);
                        alert("Erreur lors de l'import.");
                    }
                }
            };
            fetchSharedDeck();
        }
    }, [addDeck, onlineStatus]);

    const [view, setView] = useState<ViewState>('dashboard');

    const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
    const [reviewMode, setReviewMode] = useState<ReviewMode>('standard');

    const [showProfileModal, setShowProfileModal] = useState(false);
    const [showNotificationModal, setShowNotificationModal] = useState(false);
    const [showLevelModal, setShowLevelModal] = useState(false);
    const [showAiModal, setShowAiModal] = useState(false);

    // [NEW] Share Modal State
    const [deckToShare, setDeckToShare] = useState<Deck | null>(null);
    const [deckToTranslate, setDeckToTranslate] = useState<Deck | null>(null);
    const [activeDeckMenuId, setActiveDeckMenuId] = useState<string | null>(null);
    const [mobileReviewId, setMobileReviewId] = useState<string | null>(null);

    // [FIX] Move hook to top level to avoid "Rendered fewer hooks" error
    const isSyncing = useCloudStore((s: any) => s.isSyncing);

    // Routing Logic
    const currentView = !user ? 'login' : view;

    const handleDeckSelect = (id: string, mode: ReviewMode = 'standard') => {
        setSelectedDeckId(id);
        setReviewMode(mode);
        setView('review');
    };

    const handleBack = () => {
        setView('dashboard');
        setSelectedDeckId(null);
        setMobileReviewId(null); // sinon le voile de fermeture resterait sur la page
    };

    const handleEditDeck = (id: string) => {
        setSelectedDeckId(id);
        setView('edit-deck');
    };

    const handleDeleteDeck = (id: string) => {
        if (confirm(t.confirm_delete)) {
            deleteDeck(id);
        }
    };



    const handleExportDeck = (deck: Deck) => {
        const mode = confirm("Exporter en JSON (OK) ou CSV (Annuler) ?") ? 'json' : 'csv';

        let dataStr = "";
        let fileName = deck.title;

        if (mode === 'json') {
            dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(deck));
            fileName += ".json";
        } else {
            // CSV Export
            const csvContent = (deck.cards || []).map(c => `"${c.question.replace(/"/g, '""')}";"${c.answer.replace(/"/g, '""')}"`).join("\n");
            dataStr = "data:text/csv;charset=utf-8," + encodeURIComponent(csvContent);
            fileName += ".csv";
        }

        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", fileName);
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    };

    // [MODIFIED] Open Share Modal instead of direct share
    const handleShareDeck = (deck: Deck) => {
        setDeckToShare(deck);
    };



    // --- VIEWS ---

    // Auth State
    const [isLoginMode, setIsLoginMode] = useState(true);
    const [emailInput, setEmailInput] = useState('');
    const [passwordInput, setPasswordInput] = useState('');
    const [usernameInput, setUsernameInput] = useState('');
    const [authLoading, setAuthLoading] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);

    const handleLogout = async () => {
        if (!user || user.isGuest) return logout();
        const online = onlineStatus === 'available';
        if (!online && !confirm("Le service en ligne ne répond pas : vous ne pourrez pas vous reconnecter à ce compte pour l'instant.\n\nVos paquets, votre série et vos statistiques resteront ici, en mode invité. Se déconnecter ?")) return;
        const saved = online && await useCloudStore.getState().uploadData(true);
        await logout(saved);
    };

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthLoading(true);
        setAuthError(null);

        const email = emailInput.trim();
        const password = passwordInput.trim();
        const username = usernameInput.trim();

        try {
            if (isLoginMode) {
                await useAuthStore.getState().login(email, password);
            } else {
                await useAuthStore.getState().signup(email, password, username);
                alert("Compte créé ! Vérifiez vos emails pour confirmer l'inscription.");
            }
        } catch (err: any) {
            console.error(err);
            const reachable = await useOnlineStore.getState().check();
            setAuthError(reachable ? err.message || "Erreur d'authentification" : "Le service en ligne ne répond pas.");
        } finally {
            setAuthLoading(false);
        }
    };

    if (currentView === 'login') {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col items-center justify-center p-4 transition-colors duration-300">
                <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-xl w-full max-w-sm text-center">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 text-3xl">
                        ⚡
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                        {onlineStatus !== 'available' ? 'EnerGénie6P' : isLoginMode ? 'Connexion' : 'Inscription'}
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 mb-8">
                        {onlineStatus !== 'available' ? 'Des cartes à réviser au bon moment, sans compte' : isLoginMode ? 'Retrouvez vos decks' : 'Rejoignez EnerGénie'}
                    </p>

                    {onlineStatus === 'available' && <form onSubmit={handleAuth} className="space-y-4 text-left">

                        {!isLoginMode && (
                            <div>
                                <label htmlFor="pseudo" className="text-xs font-bold ml-1 text-gray-500">Pseudo</label>
                                <input
                                    id="pseudo"
                                    type="text"
                                    placeholder="KevinDu93"
                                    className="w-full px-4 py-3 bg-gray-100 dark:bg-gray-700 dark:text-white rounded-xl border-2 border-transparent focus:border-primary focus:bg-white dark:focus:bg-gray-600 outline-none transition-all"
                                    value={usernameInput}
                                    onChange={(e) => setUsernameInput(e.target.value)}
                                    required
                                />
                            </div>
                        )}

                        <div>
                            <label htmlFor="email" className="text-xs font-bold ml-1 text-gray-500">Email</label>
                            <input
                                id="email"
                                type="email"
                                placeholder="kevin@email.com"
                                className="w-full px-4 py-3 bg-gray-100 dark:bg-gray-700 dark:text-white rounded-xl border-2 border-transparent focus:border-primary focus:bg-white dark:focus:bg-gray-600 outline-none transition-all"
                                value={emailInput}
                                onChange={(e) => setEmailInput(e.target.value)}
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="mot-de-passe" className="text-xs font-bold ml-1 text-gray-500">Mot de passe | Min 6 char</label>
                            <input
                                id="mot-de-passe"
                                type="password"
                                placeholder="••••••••"
                                className="w-full px-4 py-3 bg-gray-100 dark:bg-gray-700 dark:text-white rounded-xl border-2 border-transparent focus:border-primary focus:bg-white dark:focus:bg-gray-600 outline-none transition-all"
                                value={passwordInput}
                                onChange={(e) => setPasswordInput(e.target.value)}
                                required
                                minLength={6}
                            />
                        </div>

                        {authError && (
                            <div className="bg-red-50 text-red-500 p-3 rounded-xl text-sm mb-4">
                                {authError}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={authLoading}
                            className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-lg shadow-primary/30 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                        >
                            {authLoading ? (
                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                                isLoginMode ? 'Se connecter' : 'Créer un compte'
                            )}
                        </button>
                    </form>}

                    <div className="mt-6 flex flex-col gap-4">
                        {onlineStatus === 'available' && <div className="relative flex items-center justify-center">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-200 dark:border-gray-700"></div>
                            </div>
                            <span className="relative bg-white dark:bg-gray-800 px-4 text-xs text-gray-600 dark:text-gray-300 font-medium">OU</span>
                        </div>}

                        <button
                            onClick={() => useAuthStore.getState().loginAsGuest()}
                            className={`w-full py-3 font-bold rounded-xl transition-colors flex items-center justify-center gap-2 ${onlineStatus === 'available'
                                ? 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                                : 'bg-primary text-white hover:bg-primary/90'}`}
                        >
                            <span>👻</span>
                            <span>{onlineStatus === 'available' ? "Mode Invité (Pas d'inscription)" : 'Commencer sans compte'}</span>
                        </button>

                        <OfflineNotice>Se connecter ou créer un compte est impossible pour l'instant. Vous pouvez réviser sans compte : les cartes déjà présentes dans ce navigateur sont toujours là.</OfflineNotice>

                        {onlineStatus === 'available' && <button
                            onClick={() => setIsLoginMode(!isLoginMode)}
                            className="text-sm text-gray-500 hover:text-primary transition-colors font-medium"
                        >
                            {isLoginMode ? "Je n'ai pas de compte" : "J'ai déjà un compte"}
                        </button>}
                    </div>
                </div>
            </div>
        );
    }

    if (currentView === 'review' && selectedDeckId) {
        return <ReviewScreen deckId={selectedDeckId} mode={reviewMode} onBack={handleBack} />;
    }

    if (currentView === 'import-pdf') {
        return <PdfImportScreen onBack={handleBack} onComplete={() => setView('dashboard')} />;
    }

    if (currentView === 'edit-deck' && selectedDeckId) {
        return <EditDeckScreen deckId={selectedDeckId} onBack={handleBack} />;
    }




    if (currentView === 'settings') {
        return <SettingsScreen onBack={handleBack} />;
    }

    if (view === 'store') {
        return <HubScreen onBack={() => setView('dashboard')} onDeckAdded={() => setView('dashboard')} />;
    }

    if (currentView === 'quiz' && selectedDeckId) {
        return <QuizScreen deckId={selectedDeckId} onBack={handleBack} />;
    }

    // Dashboard
    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-20 transition-colors duration-300">
            {/* Header */}
            <header className="bg-white dark:bg-gray-800 sticky top-0 z-10 px-3 sm:px-6 py-3 sm:py-4 shadow-sm flex flex-wrap justify-between items-center gap-x-4 gap-y-2 transition-colors">
                <div>
                    <h1 className="text-xl font-bold flex items-center gap-2 text-gray-900 dark:text-white">
                        <Zap className="text-primary fill-current" size={24} />
                        EnerGénie6P
                        {user?.stats?.level && (
                            <button
                                onClick={() => setShowLevelModal(true)}
                                className="flex items-center gap-1 ml-2 bg-yellow-100 dark:bg-yellow-900/30 px-2 py-0.5 rounded-full border border-yellow-200 dark:border-yellow-700 hover:scale-105 transition-transform"
                            >
                                <span className="whitespace-nowrap text-xs font-bold text-yellow-800 dark:text-yellow-400">Lv {user.stats.level}</span>
                            </button>
                        )}
                        <span className="text-xs font-normal text-gray-500 dark:text-gray-400 hidden sm:inline"> | EnerGénie6P</span>
                    </h1>
                </div>


                <div className="flex items-center gap-2 md:gap-4">
                    {/* Cloud Status Indicator */}
                    {user && !user.isGuest && (
                        <div className="hidden sm:flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
                            {isSyncing ? (
                                <>
                                    <Loader2 className="animate-spin text-blue-500" size={14} />
                                    <span className="text-blue-500">Sync...</span>
                                </>
                            ) : null}
                        </div>
                    )}


                    {/* Language Selector (Minimalist) */}
                    <div className="flex items-center gap-2 mr-2">
                        <button
                            onClick={() => setValues({ language: language === 'fr' ? 'en' : 'fr' })}
                            className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors overflow-hidden border border-gray-200 dark:border-gray-600"
                            title={language === 'fr' ? "Passer en Anglais" : "Switch to French"}
                        >
                            <img
                                src={language === 'fr' ? "https://flagcdn.com/w40/fr.png" : "https://flagcdn.com/w40/gb.png"}
                                alt={language === 'fr' ? "FR" : "EN"}
                                className="w-full h-full object-cover"
                            />
                        </button>
                    </div>

                    {/* Dark Mode Toggle */}
                    <button
                        onClick={() => setValues({ darkMode: !darkMode })}
                        className="p-2 text-gray-400 hover:text-yellow-500 hover:bg-yellow-50 dark:hover:text-yellow-300 dark:hover:bg-gray-700 rounded-full transition-colors"
                        title="Mode Sombre/Clair"
                    >
                        {darkMode ? <Sun size={20} /> : <Moon size={20} />}
                    </button>

                    {/* Notifications */}
                    <button onClick={() => setShowNotificationModal(true)} aria-label={t.notifications} className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900 rounded-full transition-colors relative" title={t.notifications}>
                        <Bell size={20} />
                    </button>


                    <button onClick={() => setView('settings')} aria-label={t.settings} className="p-2 text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors" title={t.settings}>
                        <Settings size={20} />
                    </button>

                    <button onClick={handleLogout} aria-label={t.logout} className="p-2 text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors" title={t.logout}>
                        <LogOut size={20} />
                    </button>

                    {/* Avatar with Click to Change */}
                    <button
                        onClick={() => setShowProfileModal(true)}
                        aria-label="Mon profil"
                        className="relative group"
                    >
                        <img src={user?.avatar} alt="Avatar" className="w-10 h-10 rounded-full bg-gray-200 border-2 border-white shadow-sm object-cover group-hover:opacity-80" />
                    </button>

                </div>
            </header >


            {showProfileModal && <ProfileModal onClose={() => setShowProfileModal(false)} />
            }
            {showNotificationModal && <NotificationModal onClose={() => setShowNotificationModal(false)} />}
            {showLevelModal && <LevelLadderModal onClose={() => setShowLevelModal(false)} />}
            {showAiModal && <AiDeckGeneratorModal isOpen={true} onClose={() => setShowAiModal(false)} />}
            {deckToShare && <ShareDeckModal deck={deckToShare} onClose={() => setDeckToShare(null)} />}
            {deckToTranslate && (
                <TranslateDeckModal
                    deck={deckToTranslate}
                    onClose={() => setDeckToTranslate(null)}
                    onTranslated={(newDeck) => {
                        addDeck(newDeck);
                        setDeckToTranslate(null);
                        alert("Deck traduit créé avec succès !");
                    }}
                />
            )}


            {/* Content */}
            <main className="p-6 max-w-4xl mx-auto space-y-6">

                <section>
                    <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                        <h2 className="text-2xl font-extrabold text-gray-800 dark:text-white flex items-center gap-2">
                            {t.your_decks}
                        </h2>


                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setView('store')}
                                aria-label="Ajouter du contenu"
                                className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-lg shadow-primary/30 active:scale-95 transition-all"
                            >
                                <Plus size={20} />
                                <span className="hidden sm:inline">Ajouter du contenu</span>
                            </button>
                        </div>
                    </div>
                </section>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {decks.map(deck => (
                        <div
                            key={deck.id}
                            onClick={() => handleDeckSelect(deck.id)}
                            className={`group bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-md hover:shadow-2xl border border-gray-100 dark:border-gray-700 cursor-pointer hover:border-primary/50 transition-all duration-300 hover:-translate-y-1 hover:scale-[1.02] active:scale-95 flex flex-col relative ${(mobileReviewId === deck.id || activeDeckMenuId === deck.id) ? 'z-30' : ''}`}
                            role="button"
                            tabIndex={0}
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-sm ${getDeckColor(deck.id)
                                    }`}>
                                    {deck.title.charAt(0)}
                                </div>
                                <div className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-md text-xs font-bold text-gray-600 dark:text-gray-300">
                                    {deck.cardCount} {t.cards}
                                </div>
                            </div>

                            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1 leading-tight group-hover:text-primary transition-colors line-clamp-1">
                                {deck.title}
                            </h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-4 h-10">
                                {deck.description}
                            </p>

                            <div className="w-full bg-gray-100 dark:bg-gray-700 h-1.5 rounded-full overflow-hidden mb-4">
                                <div
                                    className="h-full bg-primary rounded-full transition-all duration-1000"
                                    style={{ width: `${deck.mastery}%` }}
                                />
                            </div>

                            <div className="flex justify-between items-end mt-auto pt-4 border-t border-gray-50 dark:border-gray-700 min-h-[3rem] relative">
                                {/* LEFT: Review Actions (Hover/Click Expansion) */}
                                <div
                                    className="relative z-10"
                                    onMouseEnter={() => {
                                        if (window.matchMedia('(hover: hover)').matches) {
                                            setMobileReviewId(deck.id);
                                        }
                                    }}
                                    onMouseLeave={() => {
                                        if (window.matchMedia('(hover: hover)').matches) {
                                            setMobileReviewId(null);
                                        }
                                    }}
                                >
                                    {/* Default State: "Réviser" Button */}
                                    <div className={`transition-all duration-300 absolute left-0 bottom-0 ${(mobileReviewId === deck.id) ? 'opacity-0 pointer-events-none scale-90' : 'opacity-100 scale-100'
                                        }`}>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                // On click: if mobile, toggle; if desktop, just open and start review
                                                if (window.matchMedia('(hover: hover)').matches) {
                                                    handleDeckSelect(deck.id, 'standard');
                                                } else {
                                                    setMobileReviewId(mobileReviewId === deck.id ? null : deck.id);
                                                }
                                            }}
                                            className="flex items-center gap-2 px-4 py-2 bg-gray-50 dark:bg-gray-700/50 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl font-bold transition-colors"
                                        >
                                            <Play size={16} className="fill-current" />
                                            <span>Réviser</span>
                                        </button>
                                    </div>

                                    {/* Expanded State: 4 Actions */}
                                    <div className={`flex gap-2 transition-all duration-300 origin-left ${(mobileReviewId === deck.id) ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-2 pointer-events-none'
                                        }`}>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeckSelect(deck.id, 'standard'); }}
                                            className="flex flex-col items-center justify-center p-2 bg-white dark:bg-gray-800 text-gray-500 hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 w-12 h-14 transition-colors"
                                            title="Standard"
                                        >
                                            <Zap size={18} />
                                            <span className="text-[9px] font-bold uppercase mt-1">Std</span>
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeckSelect(deck.id, 'cramming'); }}
                                            className="flex flex-col items-center justify-center p-2 bg-white dark:bg-gray-800 text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 w-12 h-14 transition-colors"
                                            title="Urgence : tout revoir, sans changer les dates"
                                        >
                                            <Siren size={18} />
                                            <span className="text-[9px] font-bold uppercase mt-1">Urg</span>
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDeckSelect(deck.id, 'difficult'); }}
                                            className="flex flex-col items-center justify-center p-2 bg-white dark:bg-gray-800 text-gray-500 hover:text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 w-12 h-14 transition-colors"
                                            title="Difficile"
                                        >
                                            <Flame size={18} />
                                            <span className="text-[9px] font-bold uppercase mt-1">Dif</span>
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setSelectedDeckId(deck.id); setView('quiz'); }}
                                            className={`flex flex-col items-center justify-center p-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 w-12 h-14 transition-colors ${deck.cards?.some(c => c.distractors?.length)
                                                ? 'text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20'
                                                : 'text-gray-300 hover:text-purple-400'
                                                }`}
                                            title="Quiz"
                                        >
                                            <Brain size={18} />
                                            <span className="text-[9px] font-bold uppercase mt-1">Quiz</span>
                                        </button>
                                    </div>
                                </div>

                                {/* RIGHT: More Options (3 Dots) */}
                                <div className="relative">
                                    <button
                                        aria-label={`Actions du paquet ${deck.title}`}
                                        aria-expanded={activeDeckMenuId === deck.id}
                                        className={`p-2 rounded-full transition-colors ${activeDeckMenuId === deck.id
                                            ? 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100'
                                            : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                                            }`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveDeckMenuId(activeDeckMenuId === deck.id ? null : deck.id);
                                        }}
                                    >
                                        <MoreVertical size={20} />
                                    </button>

                                    {activeDeckMenuId === deck.id && (
                                        <div className="absolute right-0 bottom-full mb-2 w-48 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 py-2 z-30 animate-in fade-in zoom-in-95 duration-200 origin-bottom-right">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setActiveDeckMenuId(null); handleExportDeck(deck); }}
                                                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-3 transition-colors"
                                            >
                                                <Download size={16} className="text-gray-400" />
                                                Exporter
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setActiveDeckMenuId(null); handleShareDeck(deck); }}
                                                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-3 transition-colors"
                                            >
                                                <Share2 size={16} className="text-gray-400" />
                                                Partager
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setActiveDeckMenuId(null); handleEditDeck(deck.id); }}
                                                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-3 transition-colors"
                                            >
                                                <Pencil size={16} className="text-gray-400" />
                                                Modifier
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setActiveDeckMenuId(null); setDeckToTranslate(deck); }}
                                                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-3 transition-colors"
                                            >
                                                <Languages size={16} className="text-gray-400" />
                                                Traduire
                                            </button>
                                            <div className="h-px bg-gray-100 dark:bg-gray-700 my-1 mx-4" />
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setActiveDeckMenuId(null); handleDeleteDeck(deck.id); }}
                                                className="w-full text-left px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/10 flex items-center gap-3 transition-colors"
                                            >
                                                <Trash2 size={16} />
                                                Supprimer
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </main >

            {/* Overlay to close menu when clicking outside */}
            {(activeDeckMenuId || mobileReviewId) && (
                <div
                    className="fixed inset-0 z-20 bg-transparent"
                    onClick={() => {
                        setActiveDeckMenuId(null);
                        setMobileReviewId(null);
                    }}
                />
            )}

            {/* PWA Install Button */}
            <InstallPWAButton />
        </div >
    );
}

function getDeckColor(id: string) {
    const colors = [
        'bg-gradient-to-br from-pink-500 to-rose-400',
        'bg-gradient-to-br from-purple-500 to-indigo-400',
        'bg-gradient-to-br from-cyan-500 to-blue-400',
    ];
    return colors[parseInt(id) % colors.length] || colors[0];
}

export default App;
