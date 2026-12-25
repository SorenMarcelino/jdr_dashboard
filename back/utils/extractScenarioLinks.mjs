/** Page visée par un mark, si c'est un lien à montrer sur la carte du scénario. */
function targetPageId(mark, source) {
    const attrs = mark.attrs ?? {};
    if (mark.type === "scenarioPageLink") return attrs.pageId || null;
    if (mark.type !== "internalLink" || attrs.targetType !== "scenario") return null;
    const otherPage = String(attrs.targetId) !== String(source?.pageId);
    const sameScenario = String(attrs.scenarioId) === String(source?.scenarioId);
    return otherPage && sameScenario ? attrs.targetId || null : null;
}

/**
 * Parcourt récursivement le JSON TipTap et extrait les liens vers d'autres
 * pages du même scénario : anciens marks "scenarioPageLink" et marks
 * "internalLink". `source` : { scenarioId, pageId } de la page analysée.
 * Retourne un tableau de { targetPageId, label }.
 */
export function extractScenarioLinks(doc, source) {
    const links = [];
    if (!doc || !doc.content) return links;

    function walk(nodes) {
        for (const node of nodes) {
            for (const mark of node.marks ?? []) {
                const target = targetPageId(mark, source);
                if (target) links.push({ targetPageId: target, label: node.text || mark.attrs.label || "" });
            }
            if (node.content) {
                walk(node.content);
            }
        }
    }

    walk(doc.content);
    return links;
}
