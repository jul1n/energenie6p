
import initSqlJs from 'sql.js';
import JSZip from 'jszip';
import { decompress } from 'fzstd';

export interface AnkiCard {
    id: string;
    question: string;
    answer: string;
    tags: string[];
}

export const AnkiImportService = {
    /**
     * Parse an .apkg file and extract cards.
     */
    importApkg: async (file: File): Promise<{ title: string, cards: AnkiCard[] }> => {
        try {
            // 1. Unzip
            const zip = await JSZip.loadAsync(file);

            // Check for both legacy and modern Anki DB files
            const legacyFile = zip.file("collection.anki2");
            const modernFile = zip.file("collection.anki21"); // Zstd compressed

            if (!legacyFile && !modernFile) {
                throw new Error("Fichier collection.anki2 ou collection.anki21 introuvable. Est-ce un paquet Anki valide ?");
            }

            // 2. Load SQLite
            const SQL = await initSqlJs({
                locateFile: () => './sql-wasm.wasm'
            });

            // 3. Read DB
            let dbData: Uint8Array;

            if (modernFile) {
                // Decompress Zstd
                const compressed = await modernFile.async("uint8array");
                try {
                    dbData = decompress(compressed);
                } catch (e) {
                    console.warn("Fast decompression failed, trying fallback or file might not be compressed properly", e);
                    dbData = compressed; // Fallback, though likely to fail if actually compressed
                }
            } else {
                // Legacy is just SQLite 
                // (Note: collection.anki2 CAN be valid in new zips but empty/stub, usually anki21 is present alongside)
                // If both exist, we PREFER anki21 as it has the real data in v2 scheduler exports?
                // Actually, often anki2 is a stub and anki21 is the real one.
                dbData = await legacyFile!.async("uint8array");
            }

            const db = new SQL.Database(dbData);

            // 4. Query Notes (We simplify by just taking notes, ignoring specific card templates for now)
            // Anki schema: notes table has 'flds' (fields separated by 0x1f) and 'tags'
            const result = db.exec("SELECT flds, tags FROM notes");

            if (!result || result.length === 0) {
                return { title: file.name.replace('.apkg', ''), cards: [] };
            }

            const rows = result[0].values;
            const cards: AnkiCard[] = [];

            rows.forEach((row: any, index: number) => {
                const flds = row[0] as string;
                const tagsStr = row[1] as string;

                // Anki fields are separated by unit separator \x1f
                const fields = flds.split('\x1f');
                const cleanTags = tagsStr.trim().split(' ').filter(t => t.length > 0);

                // Heuristic: Field 0 is Front/Question, Field 1 is Back/Answer
                // Some decks have more fields, but usually first two are key.
                if (fields.length >= 2) {

                    // We remove the error check because we now SUPPORT modern versions!

                    cards.push({
                        id: `anki-${Date.now()}-${index}`,
                        question: AnkiImportService.cleanHtml(fields[0]),
                        answer: AnkiImportService.cleanHtml(fields[1]), // Or join remaining? Let's stick to 2.
                        tags: cleanTags
                    });
                } else if (fields.length === 1) {
                    cards.push({
                        id: `anki-${Date.now()}-${index}`,
                        question: AnkiImportService.cleanHtml(fields[0]),
                        answer: "...",
                        tags: cleanTags
                    });
                }
            });

            db.close();

            return {
                title: file.name.replace('.apkg', ''),
                cards: cards
            };

        } catch (error) {
            console.error("Anki Import Error:", error);
            throw new Error("Échec de l'import Anki : " + (error as Error).message);
        }
    },

    /**
     * Simple HTML cleaner if needed. Anki supports HTML, but for this Lite app we might want to strip or keep it.
     * React renders text, so basic HTML is fine if sanitized, but let's assume raw text/HTML is OK for now.
     * We'll just trim.
     */
    cleanHtml: (html: string): string => {
        // Optional: Remove minimal noisy tags if needed.
        // For now, keep as is because our flashcards might support simple HTML or Markdown later.
        // Just removing weird Anki artifacts if any.
        return html?.trim() || "";
    }
};
