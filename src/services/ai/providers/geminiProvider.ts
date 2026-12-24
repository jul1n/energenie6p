
import { AiProvider } from "../types";
import { useSettingsStore } from "../../../store/useSettingsStore";
import { GoogleGenerativeAI } from "@google/generative-ai";

export class GeminiProvider implements AiProvider {
    id = "gemini";

    validateConfig(): boolean {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        return !!config?.apiKey && config.enabled;
    }

    async generateText(prompt: string): Promise<string> {
        const config = useSettingsStore.getState().aiProviders.find(p => p.id === this.id);
        if (!config?.apiKey) throw new Error("Gemini API Key missing");

        const genAI = new GoogleGenerativeAI(config.apiKey);
        const model = genAI.getGenerativeModel({ model: config.models.primary || "gemini-flash-latest" });

        const result = await model.generateContent(prompt);
        const response = result.response;
        return response.text();
    }
}
