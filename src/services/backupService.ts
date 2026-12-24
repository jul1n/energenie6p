import { buildBackup, readBackup } from '../core/backup';
import { mergeStats } from '../core/stats';
import { useStorageAlert } from '../store/safeStorage';
import { useAuthStore } from '../store/useAuthStore';
import { useDeckStore } from '../store/useDeckStore';

export function downloadFile(content: string, type: string, name: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Télécharge tous les paquets, les dates de révision, la série et les statistiques. */
export function downloadBackup() {
    const { user, guest } = useAuthStore.getState();
    const content = buildBackup(useDeckStore.getState().decks, (user || guest)?.stats);
    downloadFile(content, 'application/json', `energenie-${new Date().toISOString().slice(0, 10)}.json`);
}

/**
 * Fusionne une sauvegarde : elle ajoute ce qui manque et garde la révision la plus récente de chaque carte.
 * Renvoie le message à afficher, ou null si la personne a refusé.
 */
export function importBackup(content: string): string | null {
    const { decks, stats } = readBackup(content);
    const cards = decks.reduce((n, d) => n + (d.cards?.length || 0), 0);
    if (!confirm(`Cette sauvegarde contient ${decks.length} paquet(s) et ${cards} carte(s).\n\nElle complète ce qui est déjà ici, sans rien effacer : pour chaque carte, la révision la plus récente est gardée. Continuer ?`)) return null;

    const deckStore = useDeckStore.getState();
    const { user, guest } = useAuthStore.getState();
    deckStore.mergeIn(decks, { undelete: true });
    if (user) useAuthStore.setState({ user: { ...user, stats: mergeStats(user.stats, stats) } });

    if (useStorageAlert.getState().failed) {
        useDeckStore.setState({ decks: deckStore.decks, deleted: deckStore.deleted });
        useAuthStore.setState({ user, guest });
        throw new Error("Cette sauvegarde est trop volumineuse pour l'espace de ce navigateur. Rien n'a été modifié.");
    }
    return `Sauvegarde ajoutée : ${decks.length} paquet(s), ${cards} carte(s), avec leur progression.`;
}
