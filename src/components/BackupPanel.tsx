import React, { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { downloadBackup, importBackup } from '../services/backupService';

/** Sauvegarde complète dans un fichier, sans compte. */
export const BackupPanel: React.FC = () => {
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setMessage('');
        setError('');
        try {
            setMessage(importBackup(await file.text()) || '');
        } catch (err: any) {
            setError(err.message);
        }
    };

    return (
        <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-300">
                Vos cartes et votre progression vivent dans ce navigateur : effacer ses données les supprime. Un fichier les garde toutes, avec les dates de révision et la série. Il sert aussi à changer d'appareil.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
                <button
                    onClick={downloadBackup}
                    className="flex-1 font-bold py-3 px-4 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2"
                >
                    <Download size={18} /> Télécharger ma progression
                </button>
                <label className="flex-1 font-bold py-3 px-4 rounded-xl border-2 border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors flex items-center justify-center gap-2 cursor-pointer focus-within:ring-2 focus-within:ring-emerald-500">
                    <Upload size={18} /> Ajouter une sauvegarde
                    <input type="file" accept=".json,application/json" className="sr-only" onChange={handleImport} />
                </label>
            </div>
            {message && <p role="status" className="text-sm font-bold text-emerald-800 dark:text-emerald-300">{message}</p>}
            {error && <p role="alert" className="text-sm font-bold text-red-700 dark:text-red-300">{error}</p>}
        </div>
    );
};
