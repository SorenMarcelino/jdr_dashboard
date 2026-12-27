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

/** « Sans thème » d'abord (même vide), puis les thèmes par ordre alphabétique. */
export function groupPagesByTheme<T extends ThemedPage>(pages: T[]): { theme: string; pages: T[] }[] {
    const themes = Array.from(new Set(pages.flatMap((page) => page.tags))).sort((a, b) =>
        a.localeCompare(b, "fr", { numeric: true })
    );
    return [NO_THEME, ...themes].map((theme) => ({
        theme,
        pages: pages.filter((page) => inTheme(page, theme)),
    }));
}

/**
 * Index de dépôt (au sens de `ThemeMove`) avant ou après la page survolée.
 * `overId` null : dépôt sur la section elle-même, donc en premier.
 */
export function insertionIndex(
    sectionIds: string[],
    pageId: string,
    overId: string | null,
    after: boolean
): number {
    if (overId === null) return 0;
    if (overId === pageId) return sectionIds.indexOf(pageId);
    return sectionIds.filter((id) => id !== pageId).indexOf(overId) + (after ? 1 : 0);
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
