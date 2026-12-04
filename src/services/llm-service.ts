import { GoogleGenerativeAI } from "@google/generative-ai";

export interface GeneratedCard {
    question: string;
    answer: string;
    tag?: string;
}

// Mock response for fallback
const MOCK_CARDS: GeneratedCard[] = [
    {
        question: "Demo Question (Mock)",
        answer: "This is a mock answer because no API key was provided.",
        tag: "Mock"
    }
];

export async function generateFlashcardsFromText(text: string, apiKey?: string, cardCount: number = 15): Promise<GeneratedCard[]> {
    if (!apiKey) {
        console.warn("No API Key provided, using mock data.");
        await new Promise(resolve => setTimeout(resolve, 1000));
        return MOCK_CARDS.slice(0, cardCount > 5 ? 5 : cardCount); // Return subset for mock
    }

    try {
        const genAI = new GoogleGenerativeAI(apiKey);

        // Try the requested model first
        let modelName = "gemini-flash-latest";
        let model = genAI.getGenerativeModel({ model: modelName });

        const prompt = `
            Act as an expert educational content creator. Your goal is to create ${cardCount} high-quality flashcards from the provided text.
            
            Strictly follow these rules:
            1. Output MUST be valid JSON only. No Markdown (\`\`\`json), no introductory text, no explanations.
            2. The JSON must be an array of objects with this exact structure:
               [{ "question": "Precise question?", "answer": "Clear and concise answer.", "tag": "Topic" }]
            3. Focus on key concepts, definitions, and important facts.
            4. "question" should be challenging but specific.
            5. "answer" should be comprehensive but readable (max 2-3 sentences).
            6. "tag" should be a short 1-word category derived from the content.
            
            Text to analyze:
            "${text.substring(0, 30000).replace(/"/g, "'")}"
        `;

        try {
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const textResponse = response.text();

            // Clean up markdown if model adds it
            const cleanJson = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
            return JSON.parse(cleanJson);
        } catch (error: any) {
            // If model not found, try listing models to help debug and fallback to gemini-pro
            console.error(`Error with ${modelName}:`, error);

            if (error.message.includes('404') || error.message.includes('not found')) {
                console.log("Attempting fallback to gemini-pro...");
                modelName = "gemini-pro";
                model = genAI.getGenerativeModel({ model: modelName });

                const result = await model.generateContent(prompt);
                const response = await result.response;
                const cleanJson = response.text().replace(/```json/g, '').replace(/```/g, '').trim();
                return JSON.parse(cleanJson);
            }
            throw error;
        }

    } catch (error) {
        console.error("Gemini API Error:", error);
        throw error;
    }
}
