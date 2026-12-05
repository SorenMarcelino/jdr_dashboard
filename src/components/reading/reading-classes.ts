// Classes des textes longs (TipTap) soumis aux réglages de lecture : taille,
// police, interligne et contraste (reading-content), colonne centrée de
// largeur réglable (reading-column). Cf. globals.css.
// Ici (et non dans src/lib) pour que Tailwind, qui ne scanne que
// src/components, src/app et src/themes, génère les utilitaires cités.

/** Texte d'une page (éditeur ou lecteur) : colonne centrée. */
export const READING_PAGE_CLASS = "reading-content reading-column prose dark:prose-invert px-6 py-4";

/** Texte d'un aperçu (popover) : réglages de texte, sans colonne. */
export const READING_PREVIEW_CLASS = "reading-content prose dark:prose-invert max-w-none";

/** En-tête d'une page (titre, thèmes…), aligné sur la colonne du texte. */
export const READING_HEADER_CLASS = "reading-column px-6";
