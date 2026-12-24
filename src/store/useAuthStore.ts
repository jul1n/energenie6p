import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { emptyStats, mergeStats, type UserStats } from '../core/stats';
import { supabase } from '../lib/supabase';
import { safeStorage } from './safeStorage';

interface UserProfile {
    id: string;
    username: string;
    email?: string;
    avatar?: string;
    avatarEdited?: boolean; // Image changée ici, pas encore envoyée
    stats?: UserStats;
    isGuest?: boolean; // [NEW] Guest Flag
    carriedFrom?: string; // Compte dont l'invité a repris les statistiques, faute de service en ligne
}

interface AuthState {
    user: UserProfile | null;
    /** Invité de cet appareil, gardé à la déconnexion pour ne pas perdre sa série ni ses statistiques. */
    guest: UserProfile | null;
    loginAsGuest: () => Promise<void>; // [NEW]
    login: (email: string, password: string) => Promise<void>;
    signup: (email: string, password: string, username: string) => Promise<void>;
    addXp: (amount: number) => void; // [NEW]
    /** « saved » : les statistiques du compte sont déjà en ligne. Sinon l'invité les reprend. */
    logout: (saved?: boolean) => Promise<void>;
    checkSession: () => Promise<void>;
    updateStats: (points?: number) => void;
    addQuizResult: (score: number, max: number, deckName: string) => void;
}

const newGuest = (): UserProfile => ({
    id: 'guest-' + Date.now(),
    username: 'Invité',
    avatar: `https://ui-avatars.com/api/?name=Invité&background=ccc&color=fff`,
    stats: emptyStats(),
    isGuest: true
});

/** Profil en ligne, complété par ce que cet appareil sait déjà du même compte. */
function joinProfile(online: UserProfile, email: string | undefined, { user, guest }: Pick<AuthState, 'user' | 'guest'>): UserProfile {
    let stats = online.stats;
    if (user?.id === online.id) stats = mergeStats(user.stats, stats);
    if (guest?.carriedFrom === online.id) stats = mergeStats(guest.stats, stats);
    const mine = user?.id === online.id && user.avatarEdited ? { avatar: user.avatar, avatarEdited: true } : {};
    return { ...online, ...mine, stats: stats || emptyStats(), email };
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            guest: null,

            loginAsGuest: async () => {
                const guest = get().guest || newGuest();
                set({ user: guest, guest });
            },

            checkSession: async () => {
                const { user } = get();
                // If already guest, stay guest
                if (user?.isGuest) return;

                const { data: { session } } = await supabase.auth.getSession();
                if (session?.user) {
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('*')
                        .eq('id', session.user.id)
                        .single();

                    if (profile && !get().user?.isGuest) {
                        set(s => ({ user: joinProfile(profile, session.user.email, s) }));
                    }
                }
            },

            login: async (email, password) => {
                const { data, error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;

                if (data.user) {
                    const { data: profile, error: profileError } = await supabase
                        .from('profiles')
                        .select('*')
                        .eq('id', data.user.id)
                        .single();

                    if (profileError) throw profileError;
                    set(s => ({ user: joinProfile(profile, data.user.email, s) }));
                }
            },

            signup: async (email, password, username) => {
                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: { data: { username } }
                });
                if (error) throw error;

                if (data.user) {
                    const newProfile: UserProfile = {
                        id: data.user.id,
                        username: username,
                        email: email, // Keep handling email in local state
                        avatar: `https://ui-avatars.com/api/?name=${username}&background=e2007a&color=fff`,
                        // Un nouveau compte reprend ce que l'invité a déjà fait sur cet appareil.
                        stats: get().guest && !get().guest?.carriedFrom ? mergeStats(get().guest?.stats) : emptyStats()
                    };

                    // Exclude email from DB insert
                    const { email: _, ...profileForDb } = newProfile;

                    const { error: profileError } = await supabase.from('profiles').insert(profileForDb);
                    if (profileError) {
                        if (profileError.code !== '23505') throw profileError;
                    }

                    set({ user: newProfile });
                }
            },

            logout: async (saved = false) => {
                const { user, guest } = get();
                if (!user) return;
                if (user.isGuest) {
                    set({ user: null, guest: user });
                    return;
                }
                const heir = guest || newGuest();
                set({
                    user: null,
                    guest: saved ? guest : { ...heir, stats: mergeStats(heir.stats, user.stats), carriedFrom: user.id }
                });
                // « local » : la session est oubliée ici même si le service ne répond pas.
                void supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
            },

            addXp: (amount: number) => {
                const { user } = get();
                if (!user || !user.stats) return;

                const currentXp = (user.stats.xp || 0) + amount;
                // Level = 1 + floor(sqrt(XP) / 5) -> 0XP=Lv1, 25XP=Lv2, 100XP=Lv3, 225XP=Lv4, 400XP=Lv5
                const newLevel = 1 + Math.floor(Math.sqrt(currentXp) / 5);

                const updatedUser = {
                    ...user,
                    stats: {
                        ...user.stats,
                        xp: currentXp,
                        level: newLevel,
                        score: (user.stats.score || 0) + amount // Keep score as legacy metric or sync with XP
                    }
                };

                set({ user: updatedUser });
            },

            updateStats: async (points = 0) => {
                const { user } = get();
                if (!user) return;

                const today = new Date().toISOString().split('T')[0];
                const lastDate = user.stats?.lastStudyDate;
                let newStreak = user.stats?.currentStreak || 0;

                if (lastDate !== today) {
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    const yesterdayStr = yesterday.toISOString().split('T')[0];

                    if (lastDate === yesterdayStr) {
                        newStreak++;
                    } else {
                        newStreak = 1;
                    }
                }

                // Optimistic Local Update
                const updatedUser = {
                    ...user,
                    stats: {
                        ...user.stats,
                        currentStreak: newStreak,
                        lastStudyDate: today,
                        totalReviews: (user.stats?.totalReviews || 0) + 1,
                        score: (user.stats?.score || 0) + points,
                        xp: (user.stats?.xp || 0) + points, // Also add XP here if points > 0
                        history: {
                            ...(user.stats?.history || {}),
                            [today]: ((user.stats?.history || {})[today] || 0) + 1
                        }
                    } as any
                    // Type assertion to bypass strict checks temporarily if stats shape evolves
                };
                set({ user: updatedUser });
            },

            addQuizResult: async (score: number, max: number, deckName: string) => {
                const { user } = get();
                if (!user) return;

                const newEntry = {
                    date: new Date().toISOString(),
                    score,
                    max,
                    deckName
                };

                const currentHistory = (user.stats as any)?.quizHistory || [];
                const updatedStats = {
                    ...user.stats,
                    quizHistory: [newEntry, ...currentHistory].slice(0, 50) // Keep last 50
                };

                const updatedUser = { ...user, stats: updatedStats };
                set({ user: updatedUser as any });
            }
        }),
        {
            name: 'srs-auth-storage',
            storage: createJSONStorage(() => safeStorage),
        }
    )
);
