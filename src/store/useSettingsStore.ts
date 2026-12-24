import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clearAiKey, loadAiKey, saveAiKey } from '../services/ai/aiKey';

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

    // AI Settings : la clé personnelle ne vit que dans cet onglet (voir services/ai/aiKey)
    aiProviders: AiProviderConfig[];

    // Admin / Limits
    aiDailyLimit: number;

    setValues: (values: Partial<SettingsState>) => void;
    setAiKey: (id: AiProviderConfig['id'], apiKey: string) => void;
    removeAiKey: () => void;
}

/** Une seule clé à la fois : celle du fournisseur choisi. */
const withKey = (providers: AiProviderConfig[], key: { id: string; apiKey: string } | null) =>
    providers.map(p => ({ ...p, apiKey: p.id === key?.id ? key.apiKey : null }));

export const hasAiKey = (state: Pick<SettingsState, 'aiProviders'>) =>
    state.aiProviders.some(p => p.enabled && p.apiKey);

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
            aiDailyLimit: 50, // Default daily limit

            aiProviders: withKey([
                {
                    id: 'groq',
                    name: 'Groq',
                    apiKey: null,
                    enabled: true,
                    models: { primary: 'openai/gpt-oss-20b' }
                },
                {
                    id: 'gemini',
                    name: 'Google Gemini',
                    apiKey: null,
                    enabled: true,
                    models: { primary: 'gemini-flash-latest' }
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
            ], loadAiKey()),

            setValues: (values) => set(state => ({ ...state, ...values })),

            setAiKey: (id, apiKey) => {
                saveAiKey({ id, apiKey });
                set(state => ({ aiProviders: withKey(state.aiProviders, { id, apiKey }) }));
            },

            removeAiKey: () => {
                clearAiKey();
                set(state => ({ aiProviders: withKey(state.aiProviders, null) }));
            }
        }),
        {
            name: 'energenie-settings',
            version: 2, // Ne pas augmenter sans « migrate » : les réglages seraient perdus
            // Ni la clé ni les fournisseurs ne vont dans localStorage, que les autres sites de cette adresse peuvent lire.
            partialize: ({ aiProviders: _, ...rest }) => rest,
            merge: (stored, current) => {
                const { aiProviders: _, geminiApiKey: __, ...rest } = (stored || {}) as Record<string, unknown>;
                return { ...current, ...rest };
            }
        }
    )
);
