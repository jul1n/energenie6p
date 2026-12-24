
import { useSettingsStore } from "../../store/useSettingsStore";
import { AiProvider } from "./types";
import { GroqProvider } from "./providers/groqProvider";
import { GeminiProvider } from "./providers/geminiProvider";
import { CloudflareProvider } from "./providers/cloudflareProvider";
import { HuggingFaceProvider } from "./providers/huggingFaceProvider";

class AiDispatcherService {
    private providers: Map<string, AiProvider>;

    constructor() {
        this.providers = new Map();
        this.providers.set('groq', new GroqProvider());
        this.providers.set('gemini', new GeminiProvider());
        this.providers.set('cloudflare', new CloudflareProvider());
        this.providers.set('huggingface', new HuggingFaceProvider());
    }

    private getSortedProviders(): AiProvider[] {
        const settings = useSettingsStore.getState().aiProviders;

        // Filter enabled providers and those with API keys (handled by validateConfig inside, but explicit check here helps)
        const enabledConfigs = settings.filter(p => p.enabled);

        return enabledConfigs
            .map(config => this.providers.get(config.id))
            .filter((p): p is AiProvider => !!p && p.validateConfig()); // Only return configured providers
    }

    private checkRateLimit(feature: string) {
        const today = new Date().toISOString().split('T')[0];
        const key = `ai_usage_${today}_${feature}`;
        const usage = parseInt(localStorage.getItem(key) || '0');
        const limit = useSettingsStore.getState().aiDailyLimit || 50;

        if (usage >= limit) {
            console.warn(`[AiDispatcher] Daily limit reached (${usage}/${limit}) for ${feature}`);
            // throw new Error(`Limite quotidienne atteinte (${limit} requêtes/jour).`);
        }
    }

    private incrementUsage(feature: string) {
        const today = new Date().toISOString().split('T')[0];
        const key = `ai_usage_${today}_${feature}`;
        const current = parseInt(localStorage.getItem(key) || '0');
        localStorage.setItem(key, (current + 1).toString());
    }

    private async withTimeout<T>(promise: Promise<T>, ms: number, providerId: string): Promise<T> {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                reject(new Error(`Timeout (${ms}ms) sur ${providerId}`));
            }, ms);

            promise
                .then(value => {
                    clearTimeout(timer);
                    resolve(value);
                })
                .catch(reason => {
                    clearTimeout(timer);
                    reject(reason);
                });
        });
    }

    async generateText(prompt: string, feature: string = 'general'): Promise<string> {
        this.checkRateLimit(feature);

        const activeProviders = this.getSortedProviders();

        if (activeProviders.length === 0) {
            throw new Error("Aucune clé d'IA. Ajoutez la vôtre dans Paramètres, Intelligence artificielle.");
        }

        const errors: string[] = [];

        for (const provider of activeProviders) {
            try {
                // 60 s : créer des dizaines de cartes prend plus de dix secondes
                const result = await this.withTimeout(provider.generateText(prompt), 60000, provider.id);

                this.incrementUsage(feature);
                return result;
            } catch (error: any) {
                console.warn(`[AiDispatcher] Provider ${provider.id} failed/timeout:`, error.message);
                errors.push(`${provider.id}: ${error.message}`);
                continue; // Try next provider
            }
        }

        throw new Error(`L'IA n'a pas répondu :\n${errors.join('\n')}`);
    }

    async generateJson(prompt: string, schemaDescription: string = "JSON"): Promise<any> {
        const jsonPrompt = `${prompt}\n\nIMPORTANT: Réponds UNIQUEMENT avec un JSON valide suivant ce format: ${schemaDescription}. Pas de markdown, pas de texte avant/après.`;

        const text = await this.generateText(jsonPrompt, 'generate_json');

        try {
            // Clean markdown code blocks if present
            const cleanText = text.replace(/```json|```/g, '').trim();
            return JSON.parse(cleanText);
        } catch (e) {
            console.error("Failed to parse JSON from AI response", text);
            throw new Error("L'IA a répondu avec un format invalide.");
        }
    }
}

export const AiDispatcher = new AiDispatcherService();
