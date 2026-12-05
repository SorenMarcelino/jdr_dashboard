// Préférences de lecture des textes longs (scénarios, règles, lore).
// Valeurs reprises côté frontend dans src/lib/reading-preferences.ts : un
// test unitaire (src/lib/reading-preferences.test.mjs) vérifie que les deux
// listes restent identiques.

/** Tailles de police proposées, en pixels. */
export const READING_FONT_SIZES = [14, 16, 18, 20, 22, 24];

/**
 * Polices proposées. `theme` = police de l'univers de jeu (EB Garamond pour
 * Hydre, Courier Prime pour Magnus, police de l'app sinon).
 */
export const READING_FONT_FAMILIES = [
    "theme",
    "literata",
    "geist",
    "atkinson",
    "arial",
    "verdana",
    "georgia",
    "times",
];

/** Largeur de la colonne de texte. */
export const READING_LINE_WIDTHS = ["narrow", "normal", "wide", "full"];

/** Interligne. */
export const READING_LINE_HEIGHTS = ["compact", "normal", "relaxed"];

export const DEFAULT_READING_PREFERENCES = Object.freeze({
    fontSize: 16,
    fontFamily: "theme",
    lineWidth: "normal",
    lineHeight: "normal",
    highContrast: false,
});
