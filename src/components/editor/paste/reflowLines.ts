// Reconnaît un texte copié d'un PDF (une ligne imprimée = un paragraphe) à sa
// forme et décide comment en recoller les lignes.
// Module pur, sans import runtime : testé directement par `node --test`.

/**
 * Ce qui relie une ligne non vide à la suivante :
 * - `space` : même phrase, jointes par une espace ;
 * - `cut` : mot coupé, le trait d'union final disparaît ;
 * - `glue` : mot composé, le trait d'union reste ;
 * - `paragraph` : nouveau paragraphe.
 */
export type LineJoint = "space" | "cut" | "glue" | "paragraph";

const MAX_LINE_LENGTH = 120;
// En dessous, c'est plutôt une liste de mots qu'une colonne de texte.
const MIN_COLUMN_WIDTH = 25;
const SHORT_LINE_RATIO = 0.75;

const SOFT_HYPHEN_END = /\u00ad$/;
const HYPHEN_END = /\p{L}[-\u2010]$/u;
const SENTENCE_END = /[.!?…][\s"»”’)]*$/;
const STARTS_LOWER = /^[\s"«“‘(]*\p{Ll}/u;
const STARTS_URL = /^(?:https?:|www\.)/;
const STARTS_ITEM = /^(?:[•●▪◦‣·*]|[-–—])\s/;
// Suites qui gardent leur trait d'union : « peut-être », « lui-même », « a-t-il ».
const COMPOUND_TAIL =
    /^(?:t-|(?:je|tu|il|elle|on|nous|vous|ils|elles|ce|ci|là|même|mêmes|être|dire)(?!\p{L}))/u;

const startsLower = (line: string) => STARTS_LOWER.test(line) && !STARTS_URL.test(line);
const endsWithHyphen = (line: string) => SOFT_HYPHEN_END.test(line) || HYPHEN_END.test(line);

const breaksSentence = (line: string, next: string) =>
    endsWithHyphen(line) || (!SENTENCE_END.test(line) && startsLower(next));

function jointBetween(line: string, next: string, longest: number): LineJoint {
    if (STARTS_ITEM.test(next)) return "paragraph";
    if (SOFT_HYPHEN_END.test(line)) return "cut";
    if (HYPHEN_END.test(line)) return startsLower(next) && !COMPOUND_TAIL.test(next) ? "cut" : "glue";
    if (line.length < longest * SHORT_LINE_RATIO && !startsLower(next)) return "paragraph";
    return "space";
}

/**
 * Liaisons entre les lignes non vides successives, ou null si le texte n'a pas
 * la forme d'un PDF et doit être collé tel quel.
 */
export function planReflow(rawLines: string[]): LineJoint[] | null {
    const lines: { text: string; afterBlank: boolean }[] = [];
    let blank = false;
    for (const raw of rawLines) {
        const text = raw.trim();
        if (text) lines.push({ text, afterBlank: blank });
        blank = !text;
    }
    if (lines.length < 2 || (lines.length === 2 && !endsWithHyphen(lines[0].text))) return null;

    const longest = Math.max(...lines.map((l) => l.text.length));
    if (longest > MAX_LINE_LENGTH || longest < MIN_COLUMN_WIDTH) return null;

    // Une ligne vide partout ne sépare rien : c'est l'interligne du PDF.
    const blanksSeparate = !lines.slice(1).every((l) => l.afterBlank);

    let breaks = 0;
    let broken = 0;
    const joints = lines.slice(1).map((next, i): LineJoint => {
        const line = lines[i].text;
        if (blanksSeparate && next.afterBlank) return "paragraph";
        breaks++;
        if (breaksSentence(line, next.text)) broken++;
        return jointBetween(line, next.text, longest);
    });
    return broken > 0 && broken * 2 >= breaks ? joints : null;
}
