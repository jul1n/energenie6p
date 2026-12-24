import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { readDeck } from '../core/backup';
import { mergeDeck, stable } from '../core/merge';
import { mergeStats } from '../core/stats';
import { downloadBackup } from '../services/backupService';
import { useDeckStore, Deck } from './useDeckStore';
import { useAuthStore } from './useAuthStore';
import { useOnlineStore } from './useOnlineStore';

interface CloudState {
    isSyncing: boolean;
    lastSyncTime: string | null;
    error: string | null;
    /** Date de la copie gardée avant la dernière restauration, s'il y en a une. */
    copyDate: string | null;

    /** Fusionne avec la version en ligne, puis envoie. Renvoie vrai si tout est en ligne. */
    uploadData: (silent?: boolean) => Promise<boolean>;
    downloadData: () => Promise<void>;
    undoRestore: () => void;
}

const COPY = 'energenie6p-avant-restauration';

function readCopy(): { date: string; decks: Deck[] } | null {
    try {
        const copy = JSON.parse(localStorage.getItem(COPY) || 'null');
        return copy && Array.isArray(copy.decks) ? copy : null;
    } catch {
        return null;
    }
}

const content = (d: Deck) => ({
    title: d.title,
    description: d.description || '',
    tags: d.tags || [],
    content: d.cards || [] // Full JSON dump
});

interface OnlineDeck { deck: Deck; updatedAt: string | null }

/** Lit les paquets du compte. Une réponse en erreur ou illisible arrête tout : rien n'est modifié. */
async function readOnline(userId: string): Promise<OnlineDeck[]> {
    // Sans session valable, la base répond « aucun paquet » au lieu d'une erreur.
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user?.id !== userId) throw new Error('Votre session est terminée. Déconnectez-vous puis reconnectez-vous.');

    const { data, error } = await supabase.from('decks').select('*').eq('user_id', userId);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Réponse illisible du service en ligne.');
    return data.map((row: any) => {
        const deck = readDeck({
            id: row.id,
            title: row.title,
            description: row.description,
            mastery: row.mastery,
            tags: row.tags,
            cards: row.content ?? []
        });
        if (!deck) throw new Error('Un paquet en ligne est illisible. Rien n\'a été modifié.');
        return { deck, updatedAt: row.updated_at ?? null };
    });
}

/** Lire, fusionner ici, puis n'écrire que les différences. Faux si un autre appareil a écrit entre-temps. */
async function syncOnce(userId: string): Promise<boolean> {
    const online = await readOnline(userId);
    const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (profileError) throw profileError;

    const user = useAuthStore.getState().user;
    if (user?.id !== userId) throw new Error('Compte changé pendant la synchronisation.');

    useDeckStore.getState().mergeIn(online.map(o => o.deck), { online: true });
    const stats = mergeStats(user.stats, profile?.stats);
    useAuthStore.setState({ user: { ...user, stats } });

    const known = new Map(online.map(o => [o.deck.id, o]));
    const synced: Record<string, number> = {};
    let clean = true;
    for (const deck of useDeckStore.getState().decks) {
        const start = Date.now();
        const seen = known.get(deck.id);
        if (!seen || stable(content(seen.deck)) !== stable(content(deck))) {
            const row = {
                ...content(deck),
                card_count: deck.cards?.length || 0,
                mastery: deck.mastery,
                updated_at: new Date().toISOString()
            };
            // L'écriture exige que la ligne soit encore celle qu'on vient de lire.
            const table = supabase.from('decks');
            let query;
            if (seen) {
                const update = table.update(row).eq('user_id', userId).eq('id', deck.id);
                query = seen.updatedAt === null ? update.is('updated_at', null) : update.eq('updated_at', seen.updatedAt);
            } else {
                query = table.insert({ ...row, id: deck.id, user_id: userId });
            }
            const { data: written, error } = await query.select('id');
            if (error && error.code !== '23505') throw error;
            if (error || !written?.length) {
                clean = false;
                continue;
            }
        }
        synced[deck.id] = start;
    }
    useDeckStore.setState(s => ({ owner: userId, synced: { ...s.synced, ...synced } }));

    const avatar = !profile || user.avatarEdited ? { avatar: user.avatar } : {};
    if (!profile || user.avatarEdited || stable(profile.stats) !== stable(stats)) {
        const { error } = profile
            ? await supabase.from('profiles').update({ stats, ...avatar }).eq('id', userId)
            : await supabase.from('profiles').insert({ id: userId, username: user.username, stats, ...avatar });
        if (error) throw error;
        useAuthStore.setState(s => s.user?.id === userId ? { user: { ...s.user, avatarEdited: undefined } } : {});
    }
    return clean;
}

const UNAVAILABLE = 'Le service en ligne ne répond pas. Vos cartes restent enregistrées dans ce navigateur.';

export const useCloudStore = create<CloudState>((set, get) => ({
    isSyncing: false,
    lastSyncTime: null,
    error: null,
    copyDate: readCopy()?.date || null,

    uploadData: async (silent = false) => {
        if (get().isSyncing) return false;
        const user = useAuthStore.getState().user;
        const refuse = (message: string) => {
            set({ error: message });
            if (!silent) alert(message);
            return false;
        };
        if (!user || user.isGuest) return silent ? false : refuse('Vous devez être connecté pour synchroniser (Mode Invité non supporté).');
        if (useOnlineStore.getState().status !== 'available') return silent ? false : refuse(UNAVAILABLE);

        const { owner } = useDeckStore.getState();
        if (owner && owner !== user.id) {
            const message = 'Les paquets de cet appareil ont été synchronisés avec un autre compte.';
            if (silent) return refuse(`${message} Touchez « Synchroniser » pour les ajouter au vôtre.`);
            if (!confirm(`${message}\n\nVoulez-vous les ajouter à votre compte ?`)) return false;
        }

        set({ isSyncing: true, error: null });
        try {
            let done = false;
            for (let i = 0; i < 3 && !done; i++) done = await syncOnce(user.id);
            if (!done) throw new Error('Un autre appareil écrit en même temps. Réessayez dans un instant.');
            set({ lastSyncTime: new Date().toLocaleTimeString() });
            if (!silent) alert('Synchronisation réussie ! ☁️');
            return true;
        } catch (err: any) {
            console.error(err);
            void useOnlineStore.getState().check();
            set({ error: err.message || 'Erreur de synchronisation' });
            if (!silent) alert('Erreur lors de la synchronisation : ' + err.message);
            return false;
        } finally {
            set({ isSyncing: false });
        }
    },

    downloadData: async () => {
        if (get().isSyncing) return;
        const user = useAuthStore.getState().user;
        const refuse = (message: string) => {
            set({ error: message });
            alert(message);
        };
        if (!user || user.isGuest) return refuse('Vous devez être connecté.');
        if (useOnlineStore.getState().status !== 'available') return refuse(UNAVAILABLE);

        set({ isSyncing: true, error: null });
        try {
            const online = await readOnline(user.id);
            const cards = online.reduce((n, o) => n + (o.deck.cards?.length || 0), 0);
            if (!cards) return refuse("Aucune sauvegarde en ligne pour ce compte. Vos paquets n'ont pas été touchés.");

            const local = useDeckStore.getState().decks;
            const last = online.map(o => o.updatedAt || '').sort().pop();
            const when = last ? ` (${new Date(last).toLocaleString()})` : '';
            if (!confirm(`La sauvegarde en ligne${when} contient ${online.length} paquet(s) et ${cards} carte(s).\n\nElle va remplacer les ${local.length} paquet(s) de cet appareil. Une copie sera gardée ici. Continuer ?`)) return;

            // Une copie déjà présente est complétée, pas écrasée : deux restaurations de suite ne perdent rien.
            const before = new Map((readCopy()?.decks || []).map(d => [d.id, d]));
            const copy = local.map(d => {
                const old = before.get(d.id);
                before.delete(d.id);
                return old ? mergeDeck(d, old) : d;
            });
            const date = new Date().toISOString();
            try {
                localStorage.setItem(COPY, JSON.stringify({ date, decks: [...copy, ...before.values()] }));
                set({ copyDate: date });
            } catch {
                downloadBackup();
                if (!confirm("Ce navigateur manque de place pour garder la copie. Elle vient d'être téléchargée dans un fichier.\n\nVérifiez que vous l'avez bien, puis confirmez la restauration.")) return;
            }

            const now = Date.now();
            useDeckStore.setState({
                decks: online.map(o => o.deck),
                owner: user.id,
                synced: Object.fromEntries(online.map(o => [o.deck.id, now])),
                deleted: {}
            });
            set({ lastSyncTime: new Date().toLocaleTimeString() });
            alert('Données restaurées ! 📥');
        } catch (err: any) {
            console.error(err);
            void useOnlineStore.getState().check();
            refuse(`Restauration impossible : ${err.message || 'erreur inconnue'}. Vos paquets n'ont pas été touchés.`);
        } finally {
            set({ isSyncing: false });
        }
    },

    undoRestore: () => {
        const copy = readCopy();
        if (!copy) return;
        useDeckStore.getState().mergeIn(copy.decks, { undelete: true });
        alert("Les paquets d'avant la restauration sont de retour. Pour chaque carte, la révision la plus récente est gardée.");
    }
}));
