import { create } from 'zustand';
import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from '../lib/supabase';

export type OnlineStatus = 'checking' | 'available' | 'unavailable';

interface OnlineState {
    /** État du service en ligne : comptes, sauvegarde, partage et Communauté en dépendent. */
    status: OnlineStatus;
    check: () => Promise<boolean>;
}

const TIMEOUT = 8000;
const RETRY = 5 * 60 * 1000;
let running: Promise<boolean> | null = null;
let lastCheck = 0;

async function probe(): Promise<boolean> {
    if (!isSupabaseConfigured) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);
    try {
        const response = await fetch(`${supabaseUrl}/auth/v1/health`, {
            headers: { apikey: supabaseAnonKey },
            cache: 'no-store',
            signal: controller.signal,
        });
        return response.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

export const useOnlineStore = create<OnlineState>((set, get) => ({
    status: 'checking',
    check: () => {
        running ??= probe().then((ok) => {
            lastCheck = Date.now();
            const status = ok ? 'available' : 'unavailable';
            if (get().status !== status) {
                set({ status });
                void (ok ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh());
            }
            return ok;
        }).finally(() => { running = null; });
        return running;
    },
}));

/** Vérifie au démarrage, puis de temps en temps : si le service revient, tout se réactive seul. */
export function watchOnline(): () => void {
    const check = () => { void useOnlineStore.getState().check(); };
    const onVisible = () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 60_000) check();
    };
    const timer = setInterval(() => {
        if (useOnlineStore.getState().status !== 'available') check();
    }, RETRY);

    check();
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
        clearInterval(timer);
        window.removeEventListener('online', check);
        window.removeEventListener('offline', check);
        document.removeEventListener('visibilitychange', onVisible);
    };
}
