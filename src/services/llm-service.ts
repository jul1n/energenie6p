import { AiDispatcher } from "./ai/aiDispatcher";

export interface GeneratedCard {
    question: string;
    answer: string;
    tag?: string;
}

/** Longueur de texte envoyée à l'IA ; le reste du document est ignoré. */
export const MAX_TEXT_LENGTH = 30000;

export async function generateFlashcardsFromText(text: string, cardCount: number = 15): Promise<GeneratedCard[]> {
    if (!text.trim()) {
        throw new Error("Aucun texte lisible dans ce document. Un PDF scanné doit d'abord passer par une reconnaissance de texte.");
    }

    const prompt = `
            Act as an expert educational content creator. Your goal is to create ${cardCount} high-quality flashcards from the provided text.
            
            Strictly follow these rules:
            1. Write the flashcards in the language of the text.
            2. The JSON must be an array of objects with this exact structure:
               [{ "question": "Precise question?", "answer": "Clear and concise answer.", "tag": "Topic" }]
            3. Focus on key concepts, definitions, and important facts. Use only facts found in the text.
            4. "question" should be challenging but specific.
            5. "answer" should be comprehensive but readable (max 2-3 sentences).
            6. "tag" should be a short 1-word category derived from the content.
            
            Text to analyze:
            "${text.substring(0, MAX_TEXT_LENGTH).replace(/"/g, "'")}"
        `;

    const data = await AiDispatcher.generateJson(prompt, "Array of {question, answer, tag}");
    const list: any[] = Array.isArray(data) ? data : Array.isArray(data?.cards) ? data.cards : [];
    const cards = list
        .filter(c => c?.question && c?.answer)
        .map(c => ({ question: String(c.question), answer: String(c.answer), tag: c.tag ? String(c.tag) : undefined }));
    if (cards.length === 0) throw new Error("L'IA n'a proposé aucune carte utilisable. Réessayez.");
    return cards;
}
