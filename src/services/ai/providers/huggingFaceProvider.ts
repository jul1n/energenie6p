
import { AiProvider } from "../types";
import { useSettingsStore } from "../../../store/useSettingsStore";

export class HuggingFaceProvider implements AiProvider {
    id = "huggingface";

    validateConfig(): boolean {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        return !!config?.apiKey && config.enabled;
    }

    async generateText(prompt: string): Promise<string> {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        if (!config?.apiKey) throw new Error("Hugging Face API Key missing");

        const model = config.models.primary || "mistralai/Mistral-7B-Instruct-v0.3";
        const url = `https://api-inference.huggingface.co/models/${model}`;

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${config.apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                inputs: prompt,
                parameters: {
                    max_new_tokens: 2048,
                    return_full_text: false
                }
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(`HF Inference Error: ${error.error || response.statusText}`);
        }

        const data = await response.json();
        // HF returns array of generated text
        if (Array.isArray(data)) {
            return data[0]?.generated_text || "";
        }
        return data?.generated_text || "";
    }
}
