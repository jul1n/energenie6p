import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { supabase } from '../lib/supabase';

interface UserProfile {
    id: string;
    username: string;
    email?: string;
    avatar?: string;
    stats?: {
        currentStreak: number;
        lastStudyDate: string;
        totalReviews: number;
        score: number;
        xp: number; // [NEW] Experience Points
        level: number; // [NEW] User Level
        history?: Record<string, number>;
    };
    isGuest?: boolean; // [NEW] Guest Flag
}

interface AuthState {
    user: UserProfile | null;
    loginAsGuest: () => Promise<void>; // [NEW]
    login: (email: string, password: string) => Promise<void>;
    signup: (email: string, password: string, username: string) => Promise<void>;
    addXp: (amount: number) => void; // [NEW]
    logout: () => Promise<void>;
    checkSession: () => Promise<void>;
    updateStats: (points?: number) => void;
    addQuizResult: (score: number, max: number, deckName: string) => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,

            loginAsGuest: async () => {
                const guestUser: UserProfile = {
                    id: 'guest-' + Date.now(),
                    username: 'Invité',
                    avatar: `https://ui-avatars.com/api/?name=Invité&background=ccc&color=fff`,
                    stats: { currentStreak: 0, lastStudyDate: '', totalReviews: 0, score: 0, xp: 0, level: 1, history: {} },
                    isGuest: true
                };
                set({ user: guestUser });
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

                    if (profile) {
                        set({ user: { ...profile, email: session.user.email } });
                    }
                }
            },

            login: async (email, password) => {
                const { data, error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;

                if (data.user) {
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('*')
                        .eq('id', data.user.id)
                        .single();

                    if (profile) {
                        set({ user: { ...profile, email: data.user.email } });
                    }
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
                        stats: { currentStreak: 0, lastStudyDate: '', totalReviews: 0, score: 0, xp: 0, level: 1, history: {} }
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

            logout: async () => {
                if (!get().user?.isGuest) {
                    await supabase.auth.signOut();
                }
                set({ user: null });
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

                if (!user.isGuest) {
                    supabase.from('profiles').update({ stats: updatedUser.stats }).eq('id', user.id).then(({ error }) => {
                        if (error) console.error('XP Sync Error', error);
                    });
                }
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

                // Fire & Forget Sync (Skip for guest)
                if (!user.isGuest) {
                    supabase.from('profiles').update({ stats: updatedUser.stats }).eq('id', user.id).then(({ error }) => {
                        if (error) console.error('Stats sync error:', error);
                    });
                }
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

                if (!user.isGuest) {
                    supabase.from('profiles').update({ stats: updatedStats }).eq('id', user.id).then(({ error }) => {
                        if (error) console.error('Quiz Sync Error', error);
                    });
                }
            }
        }),
        {
            name: 'srs-auth-storage',
            storage: createJSONStorage(() => localStorage),
        }
    )
);
