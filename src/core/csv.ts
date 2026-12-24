/** Lit un tableau CSV à deux colonnes (question, réponse), comme celui que l'application exporte. */
export function parseCsv(content: string): { question: string; answer: string }[] {
    const source = content.replace(/^\uFEFF/, '');
    const firstLine = source.split(/\r?\n/, 1)[0].replace(/"(?:[^"]|"")*"/g, '');
    const separator = firstLine.includes(';') ? ';' : firstLine.includes('\t') ? '\t' : ',';

    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    const endRow = () => {
        rows.push([...row, cell]);
        row = [];
        cell = '';
    };
    for (let i = 0; i < source.length; i++) {
        const char = source[i];
        if (quoted) {
            if (char !== '"') cell += char;
            else if (source[i + 1] === '"') { cell += '"'; i++; }
            else quoted = false;
        } else if (char === '"' && !cell) quoted = true;
        else if (char === separator) { row.push(cell); cell = ''; }
        else if (char === '\n') endRow();
        else if (char !== '\r') cell += char;
    }
    if (cell || row.length) endRow();

    return rows
        .map(([question = '', answer = '']) => ({ question: question.trim(), answer: answer.trim() }))
        .filter((c, i) => c.question && c.answer && !(i === 0 && /^question$/i.test(c.question)));
}
