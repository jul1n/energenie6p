
import { AiProvider } from "../types";
import { useSettingsStore } from "../../../store/useSettingsStore";

export class GroqProvider implements AiProvider {
    id = "groq";

    validateConfig(): boolean {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        return !!config?.apiKey && config.enabled;
    }

    async generateText(prompt: string): Promise<string> {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        if (!config?.apiKey) throw new Error("Groq API Key missing");

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${config.apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: [{ role: "user", content: prompt }],
                model: config.models.primary || "llama-3.1-8b-instant",
                temperature: 0.7
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(`Groq API Error: ${error.error?.message || response.statusText}`);
        }

        const data = await response.json();
        return data.choices[0]?.message?.content || "";
    }
}
