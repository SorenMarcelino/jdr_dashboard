// Retire les blocs « MJ uniquement » (nœud TipTap `gmOnlyBlock`) d'un document,
// pour ne jamais envoyer aux joueurs le contenu que le MJ a caché.
//
// Le document d'origine n'est pas modifié. Un nœud conteneur vidé par le
// retrait (doc, cellule de tableau, citation…) reçoit un paragraphe vide :
// leurs schémas exigent au moins un bloc, sinon TipTap rejette le contenu.

export const GM_ONLY_NODE_TYPE = "gmOnlyBlock";

function stripNode(node) {
    if (!node || typeof node !== "object" || !Array.isArray(node.content)) return node;

    const content = node.content
        .filter((child) => child?.type !== GM_ONLY_NODE_TYPE)
        .map(stripNode);

    const removedAll = content.length === 0 && node.content.length > 0;
    return { ...node, content: removedAll ? [{ type: "paragraph" }] : content };
}

export function stripGmOnlyContent(doc) {
    if (!doc || typeof doc !== "object") return doc;
    if (doc.type === GM_ONLY_NODE_TYPE) return { type: "doc", content: [{ type: "paragraph" }] };
    return stripNode(doc);
}
