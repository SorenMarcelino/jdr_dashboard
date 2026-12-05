// Préférences de lecture des scénarios, règles et lore : taille et police du
// texte, largeur de colonne, interligne, contraste renforcé.
// Module pur, sans import runtime : testé directement par `node --test`.
// Les listes d'options doivent rester identiques à celles du backend
// (back/config/readingPreferences.mjs), ce que vérifie le test.

export const READING_FONT_SIZES = [14, 16, 18, 20, 22, 24] as const;
export type ReadingFontSize = (typeof READING_FONT_SIZES)[number];

export const READING_FONT_FAMILIES = [
    "theme",
    "literata",
    "geist",
    "atkinson",
    "arial",
    "verdana",
    "georgia",
    "times",
] as const;
export type ReadingFontFamily = (typeof READING_FONT_FAMILIES)[number];

export const READING_LINE_WIDTHS = ["narrow", "normal", "wide", "full"] as const;
export type ReadingLineWidth = (typeof READING_LINE_WIDTHS)[number];

export const READING_LINE_HEIGHTS = ["compact", "normal", "relaxed"] as const;
export type ReadingLineHeight = (typeof READING_LINE_HEIGHTS)[number];

export type ReadingPreferences = {
    fontSize: ReadingFontSize;
    fontFamily: ReadingFontFamily;
    lineWidth: ReadingLineWidth;
    lineHeight: ReadingLineHeight;
    highContrast: boolean;
};

export const DEFAULT_READING_PREFERENCES: ReadingPreferences = {
    fontSize: 16,
    fontFamily: "theme",
    lineWidth: "normal",
    lineHeight: "normal",
    highContrast: false,
};

/**
 * Pile CSS de chaque police. `theme` n'en a pas : le texte garde la police de
 * l'univers de jeu. Literata, Geist et Atkinson Hyperlegible sont chargées par
 * next/font (variables posées sur <html> dans src/app/layout.tsx) ; les
 * autres sont des polices système.
 */
export const READING_FONT_STACKS: Record<ReadingFontFamily, string | null> = {
    theme: null,
    literata: 'var(--font-literata), Georgia, serif',
    geist: 'var(--font-geist-sans), Arial, sans-serif',
    atkinson: 'var(--font-atkinson), Verdana, sans-serif',
    arial: 'Arial, Helvetica, sans-serif',
    verdana: 'Verdana, Geneva, sans-serif',
    georgia: 'Georgia, "Times New Roman", serif',
    times: '"Times New Roman", Times, serif',
};

export const READING_LINE_HEIGHT_VALUES: Record<ReadingLineHeight, number> = {
    compact: 1.5,
    normal: 1.75,
    relaxed: 2,
};

/**
 * Largeur de colonne, en multiples de la taille de police (≈ 2 caractères par
 * unité) : narrow ≈ 60 caractères, normal ≈ 75, wide ≈ 95. `full` = pas de
 * limite. Exprimée en taille de police plutôt qu'en `ch` pour que le titre et
 * le texte, de tailles différentes, partagent la même colonne.
 */
export const READING_MEASURES: Record<ReadingLineWidth, number | null> = {
    narrow: 30,
    normal: 36,
    wide: 46,
    full: null,
};

const pick = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;

/** Complète avec les valeurs par défaut et écarte les valeurs inconnues. */
export function normalizeReadingPreferences(raw: unknown): ReadingPreferences {
    const prefs = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const d = DEFAULT_READING_PREFERENCES;
    return {
        fontSize: pick(prefs.fontSize, READING_FONT_SIZES, d.fontSize),
        fontFamily: pick(prefs.fontFamily, READING_FONT_FAMILIES, d.fontFamily),
        lineWidth: pick(prefs.lineWidth, READING_LINE_WIDTHS, d.lineWidth),
        lineHeight: pick(prefs.lineHeight, READING_LINE_HEIGHTS, d.lineHeight),
        highContrast: typeof prefs.highContrast === "boolean" ? prefs.highContrast : d.highContrast,
    };
}

/** Taille suivante (+1) ou précédente (−1), bornée à la liste proposée. */
export function stepFontSize(size: ReadingFontSize, direction: 1 | -1): ReadingFontSize {
    const index = READING_FONT_SIZES.indexOf(size);
    const next = Math.min(READING_FONT_SIZES.length - 1, Math.max(0, index + direction));
    return READING_FONT_SIZES[next];
}

/**
 * Variables CSS et attributs à poser sur <html> (cf. globals.css, classes
 * `reading-content` et `reading-column`). Une valeur `null` signifie : retirer.
 */
export function readingRootStyle(prefs: ReadingPreferences): {
    vars: Record<string, string | null>;
    attrs: Record<string, string | null>;
} {
    const fontStack = READING_FONT_STACKS[prefs.fontFamily];
    const measure = READING_MEASURES[prefs.lineWidth];
    return {
        vars: {
            "--reading-font-size": `${prefs.fontSize / 16}rem`,
            "--reading-line-height": String(READING_LINE_HEIGHT_VALUES[prefs.lineHeight]),
            "--reading-font-family": fontStack,
            "--reading-measure": measure === null ? null : String(measure),
        },
        attrs: {
            "data-reading-font": fontStack === null ? null : prefs.fontFamily,
            "data-reading-width": measure === null ? "full" : null,
            "data-reading-contrast": prefs.highContrast ? "high" : null,
        },
    };
}
