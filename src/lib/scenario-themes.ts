// Vue « Par thème » du sommaire d'un scénario. L'ordre des pages est unique,
// partagé avec la vue Liste : un thème n'a pas d'ordre propre.

export type ThemedPage = { _id: string; order: number; tags: string[] };

/** Section « Sans thème ». Aucun conflit possible : un thème n'est jamais vide. */
export const NO_THEME = "";

export type ThemeMove = {
    pageId: string;
    from: string;
    to: string;
    /** Position dans la section d'arrivée, page déplacée exclue. */
    index: number;
};

const inTheme = (page: ThemedPage, theme: string) =>
    theme === NO_THEME ? page.tags.length === 0 : page.tags.includes(theme);

/** Thèmes portés par les pages : ordre enregistré, puis les autres dans l'ordre des pages. */
export function orderThemes(pages: ThemedPage[], saved: string[]): string[] {
    const used = new Set(pages.flatMap((page) => page.tags));
    return Array.from(new Set([...saved.filter((theme) => used.has(theme)), ...used]));
}

/**
 * Ordre à enregistrer quand les pages passent de `before` à `after` : les
 * sections affichées gardent leur place, les nouveaux thèmes vont en bas.
 */
export function nextThemeOrder(before: ThemedPage[], after: ThemedPage[], saved: string[]): string[] {
    return orderThemes(after, orderThemes(before, saved));
}

export const sameOrder = (a: string[], b: string[]) => a.length === b.length && a.every((theme, i) => theme === b[i]);

/** Déplace un thème à `index` parmi les autres ; le même tableau si rien ne change. */
export function moveTheme(themes: string[], theme: string, index: number): string[] {
    const current = themes.indexOf(theme);
    if (current === -1 || current === index) return themes;
    const others = themes.filter((other) => other !== theme);
    return [...others.slice(0, index), theme, ...others.slice(index)];
}

/** « Sans thème » d'abord (même vide), puis les thèmes dans l'ordre donné. */
export function groupPagesByTheme<T extends ThemedPage>(
    pages: T[],
    themes: string[]
): { theme: string; pages: T[] }[] {
    return [NO_THEME, ...themes].map((theme) => ({
        theme,
        pages: pages.filter((page) => inTheme(page, theme)),
    }));
}

/**
 * Index de dépôt avant ou après l'élément survolé, élément déplacé exclu.
 * `overId` null : dépôt sur la liste elle-même, donc tout en haut ou en bas.
 */
export function insertionIndex(
    ids: string[],
    movedId: string,
    overId: string | null,
    after: boolean
): number {
    const others = ids.filter((id) => id !== movedId);
    if (overId === null) return after ? others.length : 0;
    if (overId === movedId) return ids.indexOf(movedId);
    return others.indexOf(overId) + (after ? 1 : 0);
}

function replaceTheme(tags: string[], from: string, to: string): string[] {
    if (from === to) return tags;
    if (from === NO_THEME) return [to];
    if (to === NO_THEME) return tags.filter((tag) => tag !== from);
    return Array.from(new Set(tags.map((tag) => (tag === from ? to : tag))));
}

/** Pages après le déplacement, renumérotées ; le même tableau si rien ne change. */
export function movePage<T extends ThemedPage>(pages: T[], { pageId, from, to, index }: ThemeMove): T[] {
    const page = pages.find((p) => p._id === pageId);
    if (!page) return pages;

    const section = pages.filter((p) => inTheme(p, to));
    if (from === to && section.indexOf(page) === index) return pages;

    const moved = { ...page, tags: replaceTheme(page.tags, from, to) };
    const neighbours = section.filter((p) => p !== page);

    // Rien à côté de quoi se placer, ou page absente de la section d'arrivée
    // (il lui reste d'autres thèmes) : elle garde sa place.
    if (neighbours.length === 0 || !inTheme(moved, to)) {
        return pages.map((p) => (p === page ? moved : p));
    }

    const rest = pages.filter((p) => p !== page);
    const at = index > 0 ? rest.indexOf(neighbours[Math.min(index, neighbours.length) - 1]) + 1 : rest.indexOf(neighbours[0]);
    return [...rest.slice(0, at), moved, ...rest.slice(at)].map((p, order) => ({ ...p, order }));
}
