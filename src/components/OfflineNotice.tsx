import React from 'react';
import { CloudOff } from 'lucide-react';
import { useOnlineStore } from '../store/useOnlineStore';

/** Dit clairement ce qui ne marche pas quand le service en ligne ne répond pas. Rien sinon. */
export const OfflineNotice: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
    const status = useOnlineStore(s => s.status);
    if (status === 'available') return null;
    return (
        <div role="status" className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 text-amber-900 dark:text-amber-200 rounded-xl text-sm text-left border border-amber-200 dark:border-amber-800">
            <CloudOff size={18} className="mt-0.5 shrink-0" />
            <div>
                {status === 'checking' ? <p>Vérification du service en ligne…</p> : (
                    <>
                        <p className="font-bold">Le service en ligne ne répond pas.</p>
                        <p>{children || 'Les comptes, la sauvegarde en ligne, les liens de partage et la Communauté sont indisponibles. Tout le reste fonctionne, et vos cartes restent dans ce navigateur.'}</p>
                        <p className="mt-1">Ces fonctions reviendront d'elles-mêmes dès que le service répondra.</p>
                    </>
                )}
            </div>
        </div>
    );
};
