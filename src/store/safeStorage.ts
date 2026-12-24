import { create } from 'zustand';
import type { StateStorage } from 'zustand/middleware';

/** Vrai quand le navigateur a refusé d'enregistrer (espace plein, le plus souvent). */
export const useStorageAlert = create<{ failed: boolean }>(() => ({ failed: false }));

const failing = new Set<string>();

export const safeStorage: StateStorage = {
    getItem: (name) => localStorage.getItem(name),
    removeItem: (name) => localStorage.removeItem(name),
    setItem: (name, value) => {
        try {
            localStorage.setItem(name, value);
            failing.delete(name);
        } catch (err) {
            console.error('Enregistrement impossible', err);
            failing.add(name);
        }
        if (useStorageAlert.getState().failed !== failing.size > 0) useStorageAlert.setState({ failed: failing.size > 0 });
    },
};
