
import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { useDeckStore, Deck } from './useDeckStore';
import { useAuthStore } from './useAuthStore';

interface CloudState {
    isSyncing: boolean;
    lastSyncTime: string | null;
    error: string | null;

    uploadData: (silent?: boolean) => Promise<void>;
    downloadData: () => Promise<void>;
}

export const useCloudStore = create<CloudState>((set) => ({
    isSyncing: false,
    lastSyncTime: null,
    error: null,

    uploadData: async (silent = false) => {
        const user = useAuthStore.getState().user;
        if (!user || user.isGuest) {
            if (!silent) set({ error: 'Vous devez être connecté pour synchroniser (Mode Invité non supporté).' });
            return;
        }

        set({ isSyncing: true, error: null });
        try {
            const { decks } = useDeckStore.getState();

            // 1. Sync Profile
            const { error: profileError } = await supabase
                .from('profiles')
                .upsert({
                    id: user.id,
                    username: user.username,
                    avatar: user.avatar,
                    stats: user.stats
                });

            if (profileError) throw profileError;

            // 2. Sync Decks
            // We use upsert. Ideally we should handle deletions too.
            const decksPayload = decks.map(d => ({
                id: d.id,
                user_id: user.id,
                title: d.title,
                description: d.description,
                card_count: d.cardCount,
                mastery: d.mastery,
                tags: d.tags,
                content: d.cards, // Full JSON dump
                updated_at: new Date().toISOString()
            }));

            const { error: deckError } = await supabase
                .from('decks')
                .upsert(decksPayload);

            if (deckError) throw deckError;

            set({ lastSyncTime: new Date().toLocaleTimeString(), isSyncing: false });
            if (!silent) alert('Sauvegarde réussie ! ☁️');

        } catch (err: any) {
            console.error(err);
            set({ error: err.message || 'Erreur de synchronisation', isSyncing: false });
            if (!silent) alert('Erreur lors de la sauvegarde : ' + err.message);
        }
    },

    downloadData: async () => {
        const user = useAuthStore.getState().user;
        if (!user || user.isGuest) {
            set({ error: 'Vous devez être connecté.' });
            return;
        }

        set({ isSyncing: true, error: null });
        try {
            // 1. Get Decks
            const { data: decksData, error: deckError } = await supabase
                .from('decks')
                .select('*')
                .eq('user_id', user.id);

            if (deckError) throw deckError;

            if (decksData) {
                // Convert back to local format
                const localDecks: Deck[] = decksData.map((d: any) => ({
                    id: d.id,
                    title: d.title,
                    description: d.description,
                    cardCount: d.card_count,
                    mastery: d.mastery,
                    tags: d.tags,
                    cards: d.content
                }));

                // Replace store
                useDeckStore.setState({ decks: localDecks });
                set({ lastSyncTime: new Date().toLocaleTimeString(), isSyncing: false });
                alert('Données restaurées ! 📥');
            }

        } catch (err: any) {
            console.error(err);
            set({ error: err.message, isSyncing: false });
            alert('Erreur lors du téléchargement');
        }
    }
}));
