
import { supabase } from '../lib/supabase';
import { Deck } from '../store/useDeckStore';

export const ShareService = {

    /**
     * Uploads a deck to the public_decks table and returns the public ID.
     */
    shareDeck: async (deck: Deck, authorName: string): Promise<string | null> => {
        if (!supabase) throw new Error("Supabase non configuré");

        const publicDeck = {
            title: deck.title,
            description: deck.description,
            content: deck, // Store full JSON
            author_name: authorName,
            is_demo: true, // By default, shared links are demo/public
            downloads: 0
        };

        const { data, error } = await supabase
            .from('public_decks')
            .insert(publicDeck)
            .select('id')
            .single();

        if (error) {
            console.error("Error sharing deck:", error);
            throw error;
        }

        return data?.id || null;
    },

    /**
     * Publishes a deck to the Community Store.
     */
    publishToStore: async (deck: Deck, authorName: string): Promise<boolean> => {
        // For MVP, "Store" and "Share Link" use the same table, 
        // but Store items might need a 'is_verified' or specific tag in real app.
        // Here we just upload it.
        const id = await ShareService.shareDeck(deck, authorName);
        return !!id;
    },

    /**
     * Fetches a shared deck by ID.
     */
    getSharedDeck: async (shareId: string): Promise<Deck | null> => {
        if (!supabase) return null;

        const { data, error } = await supabase
            .from('public_decks')
            .select('*')
            .eq('id', shareId)
            .single();

        if (error || !data) {
            console.error("Error fetching shared deck:", error);
            return null;
        }

        // Increment download count (fire and forget)
        supabase.rpc('increment_downloads', { row_id: shareId });

        return data.content as Deck;
    },

    /**
     * Lists recent public decks for the Store.
     */
    getPublicDecks: async (): Promise<any[]> => {
        if (!supabase) return [];

        const { data, error } = await supabase
            .from('public_decks')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) {
            console.error("Error fetching store decks:", error);
            return [];
        }

        return data || [];
    }
};
