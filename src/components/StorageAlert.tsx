import React from 'react';
import { downloadBackup } from '../services/backupService';
import { useStorageAlert } from '../store/safeStorage';

/** Prévient quand le navigateur n'a plus de place : sans cela, la progression se perdrait au rechargement. */
export const StorageAlert: React.FC = () => {
    const failed = useStorageAlert(s => s.failed);
    if (!failed) return null;
    return (
        <div role="alert" className="fixed bottom-0 inset-x-0 z-[60] p-4 bg-red-700 text-white text-sm flex flex-wrap items-center justify-center gap-3">
            <p>
                <b>Ce navigateur ne peut plus enregistrer.</b> Téléchargez votre progression avant de fermer la page, puis supprimez des paquets ou des images.
            </p>
            <button onClick={downloadBackup} className="px-4 py-2 bg-white text-red-800 font-bold rounded-lg">Télécharger ma progression</button>
        </div>
    );
};
