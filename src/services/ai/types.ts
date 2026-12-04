
export interface AiResponse {
    text: string;
    // Usage stats could be added here
}

export interface AiProvider {
    id: string;
    generateText(prompt: string): Promise<string>;
    validateConfig(): boolean;
}

export interface AiDispatcherConfig {
    maxRetries: number;
}
