import { supabase } from '../lib/supabase';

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
        if (!supabase) return {};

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
    },

    /**
     * Uploads new generated distractors to Supabase for others to use.
     * Fire and Forget (don't await strictly).
     */
    async contributeBatch(map: Record<string, string[]>) {
        if (!supabase) return;

        try {
            const rows = await Promise.all(Object.entries(map).map(async ([q, distractors]) => ({
                question_hash: await hashQuestion(q),
                question_text: q, // Optional: store clear text for auditing (if policy allows)
                distractors: distractors,
                count_usage: 1
            })));

            // Upsert (Insert or ignore if exists)
            // Note: If distinct distractors exist, maybe we shouldn't overwrite? 
            // For MVP: 'onConflict: ignore' is safest to avoid fighting over versions.
            const { error } = await supabase
                .from('public_distractors')
                .upsert(rows, { onConflict: 'question_hash', ignoreDuplicates: true });

            if (error) console.warn("CrowdService Contribute Error:", error);
            else console.log(`[CrowdService] Contributed ${rows.length} QCMs to the hive mind.`);

        } catch (err) {
            console.error("CrowdService Contribute Failed:", err);
        }
    }
};
