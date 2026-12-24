import { supabase } from '../lib/supabase';
import { useOnlineStore } from '../store/useOnlineStore';

/**
 * Service to handle Crowdsourcing of QCM Distractors.
 * "Intelligence Collective": Check if a question has already been solved by another user/AI
 * before burning API credits.
 */

// Normalize question for consistent hashing (trim, lowercase)
const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

// SHA-256 Hash for Privacy/Indexing
async function hashQuestion(text: string): Promise<string> {
    const msgBuffer = new TextEncoder().encode(normalize(text));
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export const CrowdService = {

    /**
     * Checks Supabase for existing distractors for a list of questions.
     * Returns a map of { QuestionText: Distractors[] } for the hits.
     */
    async checkBatch(questions: string[]): Promise<Record<string, string[]>> {
        if (useOnlineStore.getState().status !== 'available') return {};

        const results: Record<string, string[]> = {};
        const hashMap: Record<string, string> = {}; // Hash -> Original Question

        // 1. Prepare Hashes
        const hashes = await Promise.all(questions.map(async (q) => {
            const h = await hashQuestion(q);
            hashMap[h] = q; // Keep track to map back later
            return h;
        }));

        try {
            // 2. Query Supabase
            const { data, error } = await supabase
                .from('public_distractors')
                .select('question_hash, distractors')
                .in('question_hash', hashes);

            if (error) {
                console.warn("CrowdService Check Error:", error);
                return {};
            }

            // 3. Map back to Questions
            if (data) {
                data.forEach((row: any) => {
                    const originalQ = hashMap[row.question_hash];
                    if (originalQ && Array.isArray(row.distractors)) {
                        results[originalQ] = row.distractors;
                    }
                });
            }

            console.log(`[CrowdService] Found ${Object.keys(results).length}/${questions.length} existing QCMs.`);
            return results;

        } catch (err) {
            console.error("CrowdService Unexpected Error:", err);
            return {};
        }
    }
};
