// Catégories de PNJ : texte libre saisi par le MJ, propre à chaque partie.
// Un PNJ créé avant cette fonctionnalité n'a pas de `npcCategory`.

export type NpcLike = {
    _id: string;
    npcName?: string;
    npcCategory?: string;
};

const compare = (a: string, b: string) => a.localeCompare(b, "fr", { sensitivity: "base" });

/** Minuscules et sans accents : « fee » doit trouver « Fée ». */
const fold = (text: string) =>
    text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function matchesSearch(texts: (string | undefined)[], search: string): boolean {
    const needle = fold(search.trim());
    return !needle || texts.some((text) => fold(text ?? "").includes(needle));
}

export function sortNpcs<T extends NpcLike>(npcs: T[]): T[] {
    return [...npcs].sort((a, b) => compare(a.npcName ?? "", b.npcName ?? ""));
}

/** Groupes par ordre alphabétique ; les PNJ sans catégorie ("") en dernier. */
export function groupNpcs<T extends NpcLike>(npcs: T[]): { category: string; npcs: T[] }[] {
    const groups = new Map<string, T[]>();
    for (const npc of sortNpcs(npcs)) {
        const category = npc.npcCategory ?? "";
        const group = groups.get(category);
        if (group) group.push(npc);
        else groups.set(category, [npc]);
    }
    return Array.from(groups, ([category, members]) => ({ category, npcs: members })).sort((a, b) => {
        if (!a.category || !b.category) return a.category ? -1 : 1;
        return compare(a.category, b.category);
    });
}

export function listCategories(npcs: NpcLike[]): string[] {
    const categories = new Set(npcs.map((npc) => npc.npcCategory ?? "").filter(Boolean));
    return Array.from(categories).sort(compare);
}

/**
 * Reprend l'orthographe d'une catégorie existante si seule la casse diffère.
 * `selfId` exclut la fiche en cours, pour pouvoir corriger sa propre casse.
 */
export function resolveCategory(input: string, npcs: NpcLike[], selfId?: string): string {
    const category = input.trim();
    const others = listCategories(npcs.filter((npc) => npc._id !== selfId));
    if (others.includes(category)) return category;
    return others.find((other) => other.toLowerCase() === category.toLowerCase()) ?? category;
}
