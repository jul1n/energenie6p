
import { AiDispatcher } from "./ai/aiDispatcher";

export const AiService = {

    /**
     * Generates distractors for a batch of cards.
     */
    generateBatchDistractors: async (cards: { question: string, answer: string }[], context: string = "Culture générale"): Promise<{ [key: string]: string[] }> => {
        const cardsPrompt = cards.map((c, i) => `Q${i + 1}: "${c.question}" (Rep: "${c.answer}")`).join('\n');

        const prompt = `
    Tu es un expert en création de QCM.
    Sujet global: ${context}
    
    Voici une liste de questions/réponses :
    ${cardsPrompt}
    
    Tâche: Pour CHAQUE question, génère 3 mauvaises réponses (distracteurs) crédibles.
    
    Format de réponse OBLIGATOIRE: JSON strict.
    [
        { "q": 1, "distractors": ["Mauvaise 1", "Mauvaise 2", "Mauvaise 3"] },
        { "q": 2, "distractors": ["...", "...", "..."] }
    ]
    Ne mets pas de markdown, juste le JSON brut.
    `;

        try {
            const parsed = await AiDispatcher.generateJson(prompt, "Array of {q: number, distractors: string[]}");

            const simpleMap: { [key: string]: string[] } = {};

            if (Array.isArray(parsed)) {
                parsed.forEach((item: any, idx: number) => {
                    if (cards[idx]) {
                        simpleMap[cards[idx].question] = item.distractors;
                    }
                });
            }
            return simpleMap;
        } catch (error: any) {
            console.error("AiService Batch Error:", error);
            throw error;
        }
    },

    /**
     * Generates distractors for a single card.
     */
    generateDistractors: async (question: string, answer: string, context: string = "Culture générale"): Promise<string[]> => {
        const prompt = `
        Tu es un professeur expert en création de QCM.
        Sujet: ${context}
        Question: "${question}"
        Bonne réponse: "${answer}"
        
        Tâche: Génère 3 mauvaises réponses (distracteurs) crédibles mais clairement fausses.
        
        Format de réponse attendu: Une liste de 3 chaines de caractères séparées par des pipes "|". Rien d'autre.
        Exemple: Mauvaise Reponse 1|Mauvaise Reponse 2|Mauvaise Reponse 3
        `;

        try {
            // Using generateText because the format is simple pipe-separated
            const text = await AiDispatcher.generateText(prompt, 'generate_distractors');
            const distractors = text.trim().split('|').map(s => s.trim()).filter(s => s.length > 0);

            if (distractors.length < 3) return ["Option A", "Option B", "Option C"];
            return distractors.slice(0, 3);
        } catch (error) {
            return ["Option 1", "Option 2", "Option 3"];
        }
    },

    /**
     * Generates a full deck.
     */
    generateDeck: async (topic: string, count: number = 10): Promise<{ title: string, cards: any[] }> => {
        const prompt = `
            Tu es un générateur de flashcards expert.
            Sujet: "${topic}"
            Quantité: ${count} cartes
            Langue: Français
            
            Tâche: Crée un deck de flashcards éducatif pertinent sur le sujet.
            
            Format de sortie: JSON STRICT, Structure:
            {
                "title": "Titre du Deck",
                "cards": [
                    {
                        "question": "Question ?",
                        "answer": "Réponse",
                        "distractors": ["Fausse1", "Fausse2", "Fausse3"]
                    }
                ]
            }
        `;

        try {
            const data = await AiDispatcher.generateJson(prompt, "{ title: string, cards: [] }");

            if (!data.title || !Array.isArray(data.cards)) {
                throw new Error("Format JSON invalide reçu de l'IA");
            }

            return {
                title: data.title,
                cards: data.cards.map((c: any) => ({
                    id: Math.random().toString(36).substr(2, 9),
                    question: c.question,
                    answer: c.answer,
                    distractors: c.distractors || [],
                    easeFactor: 2.5,
                    interval: 0,
                    repetition: 0
                }))
            };
        } catch (error: any) {
            console.error("[AiService] generateDeck Error:", error);
            throw new Error(`Erreur génération: ${error.message}`);
        }
    },

    /**
     * Translates a deck to a target language.
     */
    translateDeck: async (cards: { question: string, answer: string }[], targetLang: string, context: string = "General"): Promise<{ question: string, answer: string }[]> => {
        // We chunk requests if deck is too large, but for now let's try a single batch for < 50 cards
        // or just slice it.

        const cardsPrompt = cards.slice(0, 50).map((c, i) => `Q${i + 1}: "${c.question}"\nA${i + 1}: "${c.answer}"`).join('\n---\n');

        const prompt = `
            You are a professional translator.
            Context: ${context}
            Target Language: ${targetLang}
            
            Translate the following Flashcards (Question and Answer).
            Keep the meaning precise. Adapt idioms if necessary.
            
            Input:
            ${cardsPrompt}
            
            Output format: JSON Array of objects.
            [
                { "question": "Translated Question 1", "answer": "Translated Answer 1" },
                ...
            ]
            Strict JSON. No markdown.
        `;

        try {
            const data = await AiDispatcher.generateJson(prompt, "Array of {question, answer}");
            if (Array.isArray(data)) {
                return data;
            }
            throw new Error("Format invalide");
        } catch (error: any) {
            console.error("Translation Error:", error);
            throw error;
        }
    }
};
