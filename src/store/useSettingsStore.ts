import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AiProviderConfig {
    id: 'groq' | 'gemini' | 'cloudflare' | 'huggingface';
    name: string;
    apiKey: string | null;
    enabled: boolean;
    baseUrl?: string; // For Cloudflare account ID or custom endpoints
    models: {
        primary: string;
        fallback?: string;
    };
}

interface SettingsState {
    // SM2 Settings
    baseEase: number;
    intervalModifier: number;

    // TTS Settings
    ttsEnabled: boolean;
    ttsVoice: string | null;
    ttsSpeed: number;
    readingModeDelay: number;

    // Controls
    gamerMode: boolean;

    // Appearance
    darkMode: boolean;
    language: 'fr' | 'en';

    // AI Settings [NEW]
    aiProviders: AiProviderConfig[];

    // Legacy support (to be migrated/synced)
    geminiApiKey: string | null;

    // Admin / Limits
    aiDailyLimit: number;

    setValues: (values: Partial<SettingsState>) => void;
    updateProvider: (id: string, updates: Partial<AiProviderConfig>) => void;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            baseEase: 2.5,
            intervalModifier: 1.0,
            ttsEnabled: false,
            ttsVoice: null,
            ttsSpeed: 1.2,
            readingModeDelay: 2,
            gamerMode: false,
            darkMode: false,
            language: 'fr',
            geminiApiKey: null,

            aiDailyLimit: 50, // Default daily limit

            aiProviders: [
                {
                    id: 'groq',
                    name: 'Groq',
                    apiKey: '',
                    enabled: true,
                    models: { primary: 'llama-3.1-8b-instant' }
                },
                {
                    id: 'gemini',
                    name: 'Google Gemini',
                    apiKey: '', // Default Free Tier Key
                    enabled: true,
                    models: { primary: 'gemini-2.5-flash' }
                },
                {
                    id: 'cloudflare',
                    name: 'Cloudflare Workers AI',
                    apiKey: null, // Token
                    baseUrl: '', // Account ID needed
                    enabled: false,
                    models: { primary: '@cf/meta/llama-3-8b-instruct' }
                },
                {
                    id: 'huggingface',
                    name: 'Hugging Face',
                    apiKey: null,
                    enabled: true,
                    models: { primary: 'mistralai/Mistral-7B-Instruct-v0.3' }
                }
            ],

            setValues: (values) => set(state => ({ ...state, ...values })),

            updateProvider: (id, updates) => set(state => ({
                aiProviders: state.aiProviders.map(p =>
                    p.id === id ? { ...p, ...updates } : p
                )
            }))
        }),
        {
            name: 'energenie-settings',
            version: 2, // Increment version for migration if needed
            onRehydrateStorage: () => (state) => {
                // Sync legacy gemini key to new provider if needed
                if (state && state.geminiApiKey && !state.aiProviders.find(p => p.id === 'gemini')?.apiKey) {
                    state.updateProvider('gemini', { apiKey: state.geminiApiKey });
                }
            }
        }
    )
);
