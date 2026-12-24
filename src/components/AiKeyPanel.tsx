import React, { useState } from 'react';
import { KeyRound, Trash2 } from 'lucide-react';
import { useSettingsStore } from '../store/useSettingsStore';

const PROVIDERS = [
    { id: 'gemini', name: 'Google Gemini', company: 'Google', url: 'https://aistudio.google.com/apikey' },
    { id: 'groq', name: 'Groq', company: 'Groq', url: 'https://console.groq.com/keys' },
] as const;

/** Saisie de la clé d'IA personnelle. La clé enregistrée n'est jamais réaffichée. */
export const AiKeyPanel: React.FC = () => {
    const { aiProviders, setAiKey, removeAiKey } = useSettingsStore();
    const [providerId, setProviderId] = useState<'gemini' | 'groq'>('gemini');
    const [value, setValue] = useState('');

    const active = PROVIDERS.find(p => aiProviders.some(a => a.id === p.id && a.enabled && a.apiKey));
    const chosen = PROVIDERS.find(p => p.id === providerId)!;

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        const key = value.trim();
        if (!key) return;
        setAiKey(providerId, key);
        setValue('');
    };

    return (
        <div className="space-y-4 text-left text-sm text-gray-600 dark:text-gray-300">
            {active ? (
                <div className="flex flex-wrap items-center justify-between gap-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4 rounded-xl">
                    <p role="status" className="font-medium text-green-800 dark:text-green-300">
                        Clé {active.name} prête, pour cet onglet seulement.
                    </p>
                    <button
                        type="button"
                        onClick={removeAiKey}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-red-700 dark:text-red-300 border border-red-300 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                        <Trash2 size={16} /> Effacer la clé
                    </button>
                </div>
            ) : (
                <form onSubmit={handleSave} className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <label className="font-bold sm:w-48">
                            Fournisseur
                            <select
                                value={providerId}
                                onChange={e => setProviderId(e.target.value as 'gemini' | 'groq')}
                                className="mt-1 w-full p-3 font-normal bg-gray-100 dark:bg-gray-700 dark:text-white rounded-xl"
                            >
                                {PROVIDERS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                        </label>
                        <label className="font-bold flex-1">
                            Clé API personnelle
                            <input
                                type="password"
                                value={value}
                                onChange={e => setValue(e.target.value)}
                                autoComplete="off"
                                spellCheck={false}
                                className="mt-1 w-full p-3 font-normal bg-gray-100 dark:bg-gray-700 dark:text-white rounded-xl"
                            />
                        </label>
                    </div>
                    <button
                        type="submit"
                        disabled={!value.trim()}
                        className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white font-bold rounded-xl hover:bg-purple-700 disabled:opacity-50"
                    >
                        <KeyRound size={16} /> Utiliser cette clé
                    </button>
                    <p>
                        <a href={chosen.url} target="_blank" rel="noreferrer" className="underline">Obtenir une clé {chosen.name}</a>.
                        Son usage peut vous être facturé par {chosen.company}.
                    </p>
                </form>
            )}
            <ul className="list-disc pl-5 space-y-1 text-xs">
                <li><b>Où elle est gardée :</b> dans la mémoire de cet onglet. Le fermer l'efface, sauf si vous demandez au navigateur de le rouvrir. Elle n'entre ni dans la sauvegarde ni dans la synchronisation.</li>
                <li><b>À qui elle est envoyée :</b> seulement à {(active || chosen).company}, avec le texte à traiter (sujet, cartes, extrait du PDF ou phrase à lire). N'envoyez pas de document confidentiel.</li>
                <li><b>Risque :</b> le site partage l'adresse jul1n.github.io avec d'autres projets. Une de leurs pages ouverte dans ce même onglet pourrait lire la clé. Effacez-la après usage.</li>
            </ul>
        </div>
    );
};
