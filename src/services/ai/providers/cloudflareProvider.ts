
import { AiProvider } from "../types";
import { useSettingsStore } from "../../../store/useSettingsStore";

export class CloudflareProvider implements AiProvider {
    id = "cloudflare";

    validateConfig(): boolean {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        return !!config?.apiKey && !!config.baseUrl && config.enabled;
    }

    async generateText(prompt: string): Promise<string> {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        if (!config?.apiKey || !config.baseUrl) throw new Error("Cloudflare Config missing (Key or Account ID)");

        // baseUrl should be just the Account ID in settings, so we construct the full URL
        const accountId = config.baseUrl;
        const model = config.models.primary || "@cf/meta/llama-3-8b-instruct";
        const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${config.apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: [
                    { role: "system", content: "You are a helpful assistant." },
                    { role: "user", content: prompt }
                ]
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(`Cloudflare AI Error: ${JSON.stringify(error.errors) || response.statusText}`);
        }

        const data = await response.json();
        return data.result?.response || "";
    }
}
