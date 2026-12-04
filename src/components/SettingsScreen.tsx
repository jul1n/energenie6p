import React, { useEffect, useState } from 'react';
import { useSettingsStore } from '../store/useSettingsStore';
import { TtsService } from '../services/tts-service';
import { useTranslation } from '../i18n/translations';
import { useCloudStore } from '../store/useCloudStore';
import { NotificationService } from '../services/notification-service';
import {
    ArrowLeft, Moon, Sun, Bell, Volume2, Database, UploadCloud, DownloadCloud,
    RotateCw, Monitor, Keyboard, CheckCircle, AlertTriangle, Clock, Send, Globe, Languages, Calendar
} from 'lucide-react';

interface SettingsScreenProps {
    onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onBack }) => {
    const {
        ttsEnabled, ttsVoice, ttsSpeed,
        gamerMode, darkMode, language,
        setValues
    } = useSettingsStore();

    const t = useTranslation(language);

    // Cloud
    const { uploadData, downloadData, lastSyncTime, isSyncing, error: cloudError } = useCloudStore();

    // Voices
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
    useEffect(() => {
        TtsService.getVoices().then(setVoices);
        // Request notification permission status on load
        if ('Notification' in window) {
            setNotificationPermission(Notification.permission);
        }
    }, []);

    const cleanName = (name: string) => name.replace(/^Microsoft /, '').replace(' Online (Natural)', '').replace(' Online', '');


    // Notifications Logic
    const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
    const [reminderTime, setReminderTime] = useState<number>(3600);
    // [NEW] Exact Date Picker
    const [scheduledDate, setScheduledDate] = useState<string>('');

    const handleEnableNotifications = async () => {
        const result = await NotificationService.requestPermission();
        setNotificationPermission(result);
    };

    const handleSetReminder = () => {
        NotificationService.scheduleReminder(reminderTime);
        alert(`Rappel programmé dans ${reminderTime / 60} minutes !`);
    };

    const handleSetExactReminder = () => {
        if (!scheduledDate) return;
        const target = new Date(scheduledDate);
        const now = new Date();
        const diffSeconds = (target.getTime() - now.getTime()) / 1000;

        if (diffSeconds <= 0) {
            alert("Veuillez choisir une date future.");
            return;
        }

        NotificationService.scheduleReminder(Math.floor(diffSeconds));
        alert(`Rappel programmé pour le ${target.toLocaleString()} !`);
    };

    // Helper to get Min/Max (Now to +7 days)
    const getMinMaxDate = () => {
        const now = new Date();
        const max = new Date();
        max.setDate(now.getDate() + 7);
        // Format YYYY-MM-DDTHH:mm
        const format = (d: Date) => d.toISOString().slice(0, 16);
        return { min: format(now), max: format(max) };
    };

    // Admin / Broadcast
    const [showAdmin, setShowAdmin] = useState(false);

    const [broadcastTitle, setBroadcastTitle] = useState('');
    const [broadcastMessage, setBroadcastMessage] = useState('');



    const handleBroadcast = () => {
        NotificationService.sendLocalNotification(broadcastTitle, {
            body: broadcastMessage,
            icon: '/pwa-192x192.png'
        });
        alert("Envoyé !");
        setBroadcastTitle('');
        setBroadcastMessage('');
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in p-4" onClick={onBack}>
            <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
                <header className="bg-white dark:bg-gray-800 px-6 py-4 shadow-sm flex items-center gap-4 sticky top-0 z-10 shrink-0 border-b border-gray-100 dark:border-gray-700">
                    <button onClick={onBack} aria-label={t.continue} className="text-gray-400 hover:text-gray-800 dark:hover:text-white transition-colors">
                        <ArrowLeft size={24} />
                    </button>
                    <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Monitor size={20} />
                        {t.settings}
                    </h1>
                </header>

                <main className="flex-1 p-6 w-full space-y-8 overflow-y-auto">

                    {/* --- 1. GENERAL --- */}
                    <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                            <Globe size={20} className="text-emerald-500" />
                            Général
                        </h2>

                        <div className="space-y-6">
                            {/* Language */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <Languages className="text-gray-400" size={20} />
                                    <span className="text-gray-700 dark:text-gray-300 font-medium">Langue / Language</span>
                                </div>
                                <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
                                    <button
                                        onClick={() => setValues({ language: 'fr' })}
                                        className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${language === 'fr' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-400'}`}
                                    >
                                        Français
                                    </button>
                                    <button
                                        onClick={() => setValues({ language: 'en' })}
                                        className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${language === 'en' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-400'}`}
                                    >
                                        English
                                    </button>
                                </div>
                            </div>

                            {/* Dark Mode */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    {darkMode ? <Moon className="text-indigo-400" size={20} /> : <Sun className="text-orange-400" size={20} />}
                                    <span className="text-gray-700 dark:text-gray-300 font-medium">{darkMode ? 'Mode Sombre' : 'Mode Clair'}</span>
                                </div>
                                <button
                                    onClick={() => setValues({ darkMode: !darkMode })}
                                    aria-label={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
                                    title={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
                                    className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 ${darkMode ? 'bg-indigo-500' : 'bg-gray-300'}`}
                                >
                                    <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform duration-300 ${darkMode ? 'translate-x-6' : 'translate-x-0'}`} />
                                </button>
                            </div>

                            {/* Gamer Mode */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <Keyboard className="text-gray-400" size={20} />
                                    <div>
                                        <span className="text-gray-700 dark:text-gray-300 font-medium block">Gamer Mode</span>
                                        <span className="text-xs text-gray-400">Utiliser 1, 2, 3, 4 pour répondre</span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setValues({ gamerMode: !gamerMode })}
                                    aria-label={gamerMode ? 'Désactiver le mode gamer' : 'Activer le mode gamer'}
                                    title={gamerMode ? 'Désactiver le mode gamer' : 'Activer le mode gamer'}
                                    className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 ${gamerMode ? 'bg-green-500' : 'bg-gray-300'}`}
                                >
                                    <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform duration-300 ${gamerMode ? 'translate-x-6' : 'translate-x-0'}`} />
                                </button>
                            </div>
                        </div>
                    </section>

                    {/* --- 2. NOTIFICATIONS (New consolidated section) --- */}
                    <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                            <Bell size={20} className="text-purple-500" />
                            Notifications
                        </h2>

                        <div className="space-y-6">
                            {/* Permission */}
                            <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-700/30 p-4 rounded-xl">
                                <div className="flex items-center gap-3">
                                    {notificationPermission === 'granted' ? (
                                        <CheckCircle className="text-green-500" size={20} />
                                    ) : (
                                        <AlertTriangle className="text-amber-500" size={20} />
                                    )}
                                    <span className="font-medium text-gray-700 dark:text-gray-200">
                                        {notificationPermission === 'granted' ? 'Autorisées' : 'Non autorisées'}
                                    </span>
                                </div>
                                {notificationPermission !== 'granted' && (
                                    <button
                                        onClick={handleEnableNotifications}
                                        className="px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-lg hover:bg-primary/90 transition-colors"
                                    >
                                        Activer
                                    </button>
                                )}
                            </div>

                            {/* Reminder */}
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-bold text-gray-500 dark:text-gray-400 flex items-center gap-2">
                                    <Clock size={14} />
                                    M'envoyer un rappel dans...
                                </label>
                                <div className="flex gap-2">
                                    <select
                                        value={reminderTime}
                                        onChange={(e) => setReminderTime(Number(e.target.value))}
                                        className="bg-gray-100 dark:bg-gray-700 dark:text-white px-3 py-2 rounded-xl text-sm outline-none flex-1"
                                    >
                                        <option value={300}>5 minutes</option>
                                        <option value={1800}>30 minutes</option>
                                        <option value={3600}>1 heure</option>
                                        <option value={21600}>6 heures</option>
                                        <option value={86400}>24 heures</option>
                                    </select>
                                    <button
                                        onClick={handleSetReminder}
                                        disabled={notificationPermission !== 'granted'}
                                        className="px-4 py-2 bg-gray-900 dark:bg-white dark:text-black text-white text-sm font-bold rounded-xl hover:opacity-90 disabled:opacity-50 transition-colors"
                                    >
                                        Programmer
                                    </button>
                                </div>

                                {/* Exact Date Scheduler [NEW] */}
                                <div className="flex flex-col gap-2 pt-4 border-t border-gray-100 dark:border-gray-700">
                                    <label className="text-sm font-bold text-gray-500 dark:text-gray-400 flex items-center gap-2">
                                        <Calendar size={14} />
                                        Ou choisir une date précise (Max 7j)
                                    </label>
                                    <div className="flex gap-2">
                                        <input
                                            type="datetime-local"
                                            value={scheduledDate}
                                            min={getMinMaxDate().min}
                                            max={getMinMaxDate().max}
                                            onChange={(e) => setScheduledDate(e.target.value)}
                                            className="bg-gray-100 dark:bg-gray-700 dark:text-white px-3 py-2 rounded-xl text-xs md:text-sm outline-none flex-1 font-mono"
                                        />
                                        <button
                                            onClick={handleSetExactReminder}
                                            disabled={notificationPermission !== 'granted' || !scheduledDate}
                                            className="px-4 py-2 bg-purple-600 text-white text-sm font-bold rounded-xl hover:bg-purple-700 disabled:opacity-50 disabled:bg-gray-400 transition-colors"
                                        >
                                            OK
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* --- 3. AUDIO & TTS --- */}
                    <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                            <Volume2 size={20} className="text-pink-500" />
                            Audio & Lecture (TTS)
                        </h2>

                        <div className="space-y-6">
                            {/* 3 Options Selection */}
                            <div className="grid grid-cols-3 gap-3">
                                {/* Option 1: OFF */}
                                <button
                                    onClick={() => setValues({ ttsEnabled: false })}
                                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all gap-2 ${!ttsEnabled
                                        ? 'border-gray-500 bg-gray-100 dark:bg-gray-700 dark:border-gray-500'
                                        : 'border-transparent bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700'
                                        }`}
                                >
                                    <div className={`p-2 rounded-full ${!ttsEnabled ? 'bg-gray-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-400'}`}>
                                        <Volume2 size={24} className={!ttsEnabled ? "text-white" : ""} />
                                    </div>
                                    <span className={`font-bold text-sm ${!ttsEnabled ? 'text-gray-900 dark:text-white' : 'text-gray-500'}`}>
                                        Désactivé
                                    </span>
                                </button>

                                {/* Option 2: Microsoft / Standard */}
                                <button
                                    onClick={() => {
                                        // If switching to Microsoft, pick a default non-Gemini voice if current is Gemini or null
                                        let newVoice = ttsVoice;
                                        if (!newVoice || newVoice.includes('Gemini')) {
                                            const defaultVoice = voices.find(v => !v.name.includes('Gemini'));
                                            newVoice = defaultVoice ? defaultVoice.name : null;
                                        }
                                        setValues({ ttsEnabled: true, ttsVoice: newVoice });
                                    }}
                                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all gap-2 ${ttsEnabled && !ttsVoice?.includes('Gemini')
                                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-500'
                                        : 'border-transparent bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700'
                                        }`}
                                >
                                    <div className={`p-2 rounded-full ${ttsEnabled && !ttsVoice?.includes('Gemini') ? 'bg-blue-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-400'}`}>
                                        <Monitor size={24} />
                                    </div>
                                    <span className={`font-bold text-sm ${ttsEnabled && !ttsVoice?.includes('Gemini') ? 'text-blue-700 dark:text-blue-300' : 'text-gray-500'}`}>
                                        Microsoft
                                    </span>
                                </button>

                                {/* Option 3: Gemini AI */}
                                <button
                                    onClick={() => setValues({ ttsEnabled: true, ttsVoice: 'Gemini 2.5 Flash (AI)' })}
                                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all gap-2 ${ttsEnabled && ttsVoice?.includes('Gemini')
                                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 dark:border-purple-500'
                                        : 'border-transparent bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700'
                                        }`}
                                >
                                    <div className={`p-2 rounded-full ${ttsEnabled && ttsVoice?.includes('Gemini') ? 'bg-purple-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-400'}`}>
                                        <Database size={24} /> {/* Using Database icon as generic for AI/Server, or spark if available elsewhere */}
                                    </div>
                                    <span className={`font-bold text-sm ${ttsEnabled && ttsVoice?.includes('Gemini') ? 'text-purple-700 dark:text-purple-300' : 'text-gray-500'}`}>
                                        Gemini AI
                                    </span>
                                </button>
                            </div>

                            {/* Settings Content Based on Mode */}
                            {ttsEnabled && !ttsVoice?.includes('Gemini') && (
                                <div className="space-y-4 animate-fade-in p-4 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-700">
                                    <div>
                                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Voix Système (Microsoft/Browser)</label>
                                        <select
                                            aria-label="Sélectionner une voix Microsoft ou système"
                                            className="w-full p-3 bg-white dark:bg-gray-800 dark:text-white rounded-xl border border-gray-200 dark:border-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
                                            value={ttsVoice || ''}
                                            onChange={(e) => {
                                                const v = voices.find(vo => vo.name === e.target.value);
                                                setValues({ ttsVoice: v ? v.name : null });
                                            }}
                                        >
                                            <option value="">Par défaut</option>
                                            {voices.filter(v => !v.name.includes('Gemini')).map(voice => (
                                                <option key={voice.name} value={voice.name}>
                                                    {cleanName(voice.name)} ({voice.lang})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Vitesse: x{ttsSpeed}</label>
                                        <div className="flex items-center gap-4">
                                            <span className="text-xs font-mono text-gray-400">0.5</span>
                                            <input
                                                type="range"
                                                min="0.5"
                                                max="2"
                                                step="0.1"
                                                value={ttsSpeed}
                                                onChange={(e) => setValues({ ttsSpeed: parseFloat(e.target.value) })}
                                                className="w-full accent-blue-500 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                                            />
                                            <span className="text-xs font-mono text-gray-400">2.0</span>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => TtsService.speak("Ceci est une voix Microsoft standard.", ttsVoice, ttsSpeed)}
                                        className="w-full py-2 flex items-center justify-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-bold text-gray-700 dark:text-gray-300"
                                    >
                                        <Volume2 size={16} /> Tester cette voix
                                    </button>
                                </div>
                            )}

                            {ttsEnabled && ttsVoice?.includes('Gemini') && (
                                <div className="space-y-4 animate-fade-in p-4 bg-purple-50 dark:bg-purple-900/10 rounded-xl border border-purple-100 dark:border-purple-900/50">
                                    <div className="flex items-start gap-3">
                                        <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg text-purple-600 dark:text-purple-400">
                                            <Database size={20} />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-purple-900 dark:text-purple-100">Voix Neural HD (Gemini)</h3>
                                            <p className="text-sm text-purple-700 dark:text-purple-300 mt-1">
                                                Utilise l'intelligence artificielle de Google. Choisissez le timbre de voix ci-dessous.
                                            </p>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Timbre de voix</label>
                                        <select
                                            aria-label="Sélectionner une voix Gemini AI"
                                            className="w-full p-3 bg-white dark:bg-gray-800 dark:text-white rounded-xl border border-purple-200 dark:border-purple-800 outline-none focus:ring-2 focus:ring-purple-500"
                                            value={ttsVoice || 'Gemini: Aoede'}
                                            onChange={(e) => setValues({ ttsVoice: e.target.value })}
                                        >
                                            <optgroup label="🎭 Dynamiques & Énergiques">
                                                <option value="Gemini: Puck">Puck (Upbeat)</option>
                                                <option value="Gemini: Fenrir">Fenrir (Excitable)</option>
                                                <option value="Gemini: Laomedeia">Laomedeia (Upbeat)</option>
                                                <option value="Gemini: Sadachbia">Sadachbia (Lively)</option>
                                                <option value="Gemini: Lysithea">Lysithea (Confident)</option>
                                            </optgroup>
                                            <optgroup label="😌 Calmes & Posées">
                                                <option value="Gemini: Kore">Kore (Firm)</option>
                                                <option value="Gemini: Adhara">Adhara (Calm)</option>
                                                <option value="Gemini: Thebe">Thebe (Calm)</option>
                                                <option value="Gemini: Elara">Elara (Calm)</option>
                                                <option value="Gemini: Orus">Orus (Firm)</option>
                                            </optgroup>
                                            <optgroup label="✨ Claires & Brillantes">
                                                <option value="Gemini: Aoede">Aoede (Breezy) ⭐</option>
                                                <option value="Gemini: Zephyr">Zephyr (Bright)</option>
                                                <option value="Gemini: Autonoe">Autonoe (Bright)</option>
                                                <option value="Gemini: Larissa">Larissa (Bright)</option>
                                                <option value="Gemini: Iapetus">Iapetus (Clear)</option>
                                                <option value="Gemini: Erinome">Erinome (Clear)</option>
                                            </optgroup>
                                            <optgroup label="🌊 Douces & Chaleureuses">
                                                <option value="Gemini: Algieba">Algieba (Smooth)</option>
                                                <option value="Gemini: Despina">Despina (Smooth)</option>
                                                <option value="Gemini: Achernar">Achernar (Soft)</option>
                                                <option value="Gemini: Gacrux">Gacrux (Warm)</option>
                                                <option value="Gemini: Thalassa">Thalassa (Mellow)</option>
                                                <option value="Gemini: Galatea">Galatea (Mellow)</option>
                                            </optgroup>
                                            <optgroup label="🎙️ Professionnelles">
                                                <option value="Gemini: Charon">Charon (Informative)</option>
                                                <option value="Gemini: Schedar">Schedar (Even)</option>
                                                <option value="Gemini: Achird">Achird (Friendly)</option>
                                                <option value="Gemini: Algenib">Algenib (Gravelly)</option>
                                            </optgroup>
                                            <optgroup label="🌟 Autres Styles">
                                                <option value="Gemini: Callirrhoe">Callirrhoe (Easy-going)</option>
                                                <option value="Gemini: Umbriel">Umbriel (Easy-going)</option>
                                                <option value="Gemini: Enceladus">Enceladus (Breathy)</option>
                                                <option value="Gemini: Leda">Leda (Youthful)</option>
                                            </optgroup>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Vitesse: x{ttsSpeed}</label>
                                        <div className="flex items-center gap-4">
                                            <span className="text-xs font-mono text-gray-400">0.5</span>
                                            <input
                                                type="range"
                                                min="0.5"
                                                max="2"
                                                step="0.1"
                                                value={ttsSpeed}
                                                onChange={(e) => setValues({ ttsSpeed: parseFloat(e.target.value) })}
                                                className="w-full accent-purple-500 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                                            />
                                            <span className="text-xs font-mono text-gray-400">2.0</span>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => TtsService.speak("Bonjour, voici un tout nouvel exemple avec cette voix Gemini.", ttsVoice, ttsSpeed)}
                                        className="w-full py-2 flex items-center justify-center gap-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm font-bold shadow-lg shadow-purple-200 dark:shadow-none"
                                    >
                                        <Volume2 size={16} /> Tester cette voix
                                    </button>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* --- 4. CLOUD SYNC --- */}
                    <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                        <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                            <Database size={20} className="text-blue-500" />
                            Sauvegarde Cloud
                        </h2>

                        {cloudError && (
                            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4 font-bold border border-red-100">
                                ⚠️ {cloudError}
                            </div>
                        )}

                        <div className="flex gap-3">
                            <button
                                onClick={() => uploadData(false)}
                                disabled={isSyncing}
                                className={`flex-1 font-bold py-3 rounded-xl shadow-lg shadow-blue-200 dark:shadow-none transition-all flex items-center justify-center gap-2 ${isSyncing ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-blue-500 text-white hover:bg-blue-600 hover:scale-105 active:scale-95'}`}
                            >
                                {isSyncing ? <RotateCw className="animate-spin" size={18} /> : <UploadCloud size={18} />}
                                Sauvegarder
                            </button>
                            <button
                                onClick={downloadData}
                                disabled={isSyncing}
                                className="flex-1 font-bold py-3 rounded-xl border-2 border-blue-500 text-blue-600 dark:text-blue-400 dark:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all flex items-center justify-center gap-2"
                            >
                                {isSyncing ? <RotateCw className="animate-spin" size={18} /> : <DownloadCloud size={18} />}
                                Restaurer
                            </button>
                        </div>
                        {lastSyncTime && (
                            <p className="text-xs text-center text-gray-400 mt-2">
                                Dernière synchro : {lastSyncTime}
                            </p>
                        )}
                    </section>

                    {/* --- 5. DANGER ZONE / ADMIN --- */}
                    <section className="pt-8">
                        {!showAdmin ? (
                            <button
                                onClick={() => {
                                    const pwd = prompt("Mot de passe Admin ?");
                                    if (pwd === "Tr5!mP9#kL2$vN8@xQ4zW1&y") setShowAdmin(true);
                                }}
                                className="text-xs text-gray-300 hover:text-gray-500 mx-auto block"
                            >
                                Zone Admin
                            </button>
                        ) : (
                            <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl border border-red-100 dark:border-red-900">
                                <div className="mb-4">
                                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Limite IA Quotidienne</label>
                                    <input
                                        type="number"
                                        className="w-full p-2 rounded text-sm bg-white dark:bg-gray-900 border dark:border-gray-700 dark:text-white"
                                        value={useSettingsStore.getState().aiDailyLimit}
                                        onChange={e => useSettingsStore.getState().setValues({ aiDailyLimit: parseInt(e.target.value) })}
                                    />
                                </div>

                                <div className="border-t border-red-100 dark:border-red-900 pt-4 mt-4">
                                    <h3 className="font-bold text-red-600 flex items-center gap-2 mb-2">
                                        <Send size={16} /> Admin Broadcast
                                    </h3>
                                    <input
                                        className="w-full mb-2 p-2 rounded text-sm bg-white dark:bg-gray-900 border dark:border-gray-700 dark:text-white"
                                        placeholder="Titre"
                                        value={broadcastTitle}
                                        onChange={e => setBroadcastTitle(e.target.value)}
                                    />
                                    <textarea
                                        className="w-full mb-2 p-2 rounded text-sm bg-white dark:bg-gray-900 border dark:border-gray-700 dark:text-white"
                                        placeholder="Message"
                                        value={broadcastMessage}
                                        onChange={e => setBroadcastMessage(e.target.value)}
                                    />
                                    <button onClick={handleBroadcast} className="bg-red-600 text-white px-4 py-1.5 rounded-lg text-sm font-bold shadow-lg hover:bg-red-700 hover:scale-105 transition-all">
                                        Envoyer Push
                                    </button>
                                </div>
                            </div>
                        )}
                    </section>

                </main>
            </div>
        </div >
    );
};
