/**
 * Clé d'IA personnelle. Elle reste dans sessionStorage : propre à l'onglet, effacée à sa fermeture.
 * localStorage serait lisible par tous les sites publiés à la même adresse (jul1n.github.io).
 */
export interface AiKey { id: string; apiKey: string }

const NAME = 'energenie6p-cle-ia';

export function loadAiKey(): AiKey | null {
    try {
        const key = JSON.parse(sessionStorage.getItem(NAME) || 'null');
        return key?.id && key?.apiKey ? key : null;
    } catch {
        return null;
    }
}

export function saveAiKey(key: AiKey) {
    try {
        sessionStorage.setItem(NAME, JSON.stringify(key));
    } catch { /* stockage refusé : la clé ne vaut que jusqu'au rechargement */ }
}

export function clearAiKey() {
    try {
        sessionStorage.removeItem(NAME);
    } catch { /* rien n'avait été gardé */ }
}
