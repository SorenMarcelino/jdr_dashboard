// Liens internes entre pages de scénario, règles et lore : cible d'un lien,
// son URL, et la recherche de l'outil « Lier ».

export type LinkTargetType = "scenario" | "rule" | "lore";

export type LinkTarget = {
    targetType: LinkTargetType;
    /** Page de scénario, ou entrée de règles ou de lore. */
    targetId: string;
    /** Scénario de la page ; null pour une entrée. */
    scenarioId: string | null;
    /** Titre visé ; null : la page entière. */
    headingId: string | null;
};

/** Document où l'on se trouve. */
export type LinkSource = Omit<LinkTarget, "headingId">;

export type HeadingRef = { id: string; level: number; text: string };
export type LinkDoc = { _id: string; title: string; headings: HeadingRef[] };

/** Réponse de GET /games/:gameId/link-targets. */
export type LinkTargetsIndex = {
    scenarios: { _id: string; title: string; pages: LinkDoc[] }[];
    lore: LinkDoc[];
    rule: LinkDoc[];
};

export type LinkGroupDoc = { target: LinkTarget; title: string; headings: HeadingRef[] };
export type LinkGroup = {
    kind: "current" | LinkTargetType;
    /** Titre du scénario ; null pour les autres groupes. */
    title: string | null;
    docs: LinkGroupDoc[];
};

/** Éléments cliquables : nouveaux liens, puis anciens liens de page et de règle/lore. */
export const LINK_SELECTOR = "[data-internal-link], [data-page-link], [data-knowledge-ref]";

export function linkHref(gameId: string, { targetType, targetId, scenarioId, headingId }: LinkTarget): string {
    const hash = headingId ? `#${encodeURIComponent(headingId)}` : "";
    if (targetType === "scenario") return `/game/${gameId}/scenario/${scenarioId}?page=${targetId}${hash}`;
    return `/game/${gameId}/${targetType === "rule" ? "rules" : "lore"}?entry=${targetId}${hash}`;
}

/** Cible d'un élément de lien affiché. `scenarioId` : scénario courant (anciens liens de page). */
export function linkTargetFromElement(
    el: Pick<Element, "getAttribute">,
    scenarioId: string | null
): LinkTarget | null {
    const targetId = el.getAttribute("data-internal-link");
    if (targetId) {
        return {
            targetType: el.getAttribute("data-target-type") as LinkTargetType,
            targetId,
            scenarioId: el.getAttribute("data-scenario-id"),
            headingId: el.getAttribute("data-heading-id"),
        };
    }
    const pageId = el.getAttribute("data-page-link");
    if (pageId) return { targetType: "scenario", targetId: pageId, scenarioId, headingId: null };
    const entryId = el.getAttribute("data-knowledge-ref");
    if (entryId) {
        const targetType = el.getAttribute("data-entry-type") === "lore" ? "lore" : "rule";
        return { targetType, targetId: entryId, scenarioId: null, headingId: null };
    }
    return null;
}

const normalize = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

/**
 * Résultats de l'outil « Lier » : page courante (ses titres, lus dans
 * l'éditeur), scénario courant, autres scénarios, lore, règles. Une page
 * trouvée par son nom garde tous ses titres ; sinon, seulement ceux trouvés.
 */
export function buildLinkGroups(
    index: LinkTargetsIndex,
    query: string,
    current: LinkSource,
    currentHeadings: HeadingRef[]
): LinkGroup[] {
    const needle = normalize(query);
    const matches = (text: string) => normalize(text).includes(needle);

    const toDocs = (docs: LinkDoc[], targetType: LinkTargetType, scenarioId: string | null): LinkGroupDoc[] =>
        docs.flatMap((doc) => {
            if (doc._id === current.targetId) return [];
            const headings = matches(doc.title) ? doc.headings : doc.headings.filter((h) => matches(h.text));
            if (headings.length === 0 && !matches(doc.title)) return [];
            return [{ target: { targetType, targetId: doc._id, scenarioId, headingId: null }, title: doc.title, headings }];
        });

    const currentTitle = findLinkTarget(index, { ...current, headingId: null })?.title ?? "";
    const ownHeadings = currentHeadings.filter((h) => matches(h.text));
    const scenarios = [...index.scenarios].sort(
        (a, b) => Number(b._id === current.scenarioId) - Number(a._id === current.scenarioId)
    );

    const groups: LinkGroup[] = [
        {
            kind: "current",
            title: null,
            docs: ownHeadings.length > 0
                ? [{ target: { ...current, headingId: null }, title: currentTitle, headings: ownHeadings }]
                : [],
        },
        ...scenarios.map((s) => ({ kind: "scenario" as const, title: s.title, docs: toDocs(s.pages, "scenario", s._id) })),
        { kind: "lore", title: null, docs: toDocs(index.lore, "lore", null) },
        { kind: "rule", title: null, docs: toDocs(index.rule, "rule", null) },
    ];
    return groups.filter((g) => g.docs.length > 0);
}

/** Noms actuels de la page et du titre visés ; null si la page n'existe plus. */
export function findLinkTarget(
    index: LinkTargetsIndex,
    target: LinkTarget
): { title: string; heading: string | null } | null {
    const docs =
        target.targetType === "scenario"
            ? index.scenarios.find((s) => s._id === target.scenarioId)?.pages
            : index[target.targetType];
    const doc = docs?.find((d) => d._id === target.targetId);
    if (!doc) return null;
    return { title: doc.title, heading: doc.headings.find((h) => h.id === target.headingId)?.text ?? null };
}
