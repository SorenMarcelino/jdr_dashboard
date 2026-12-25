// Liens internes (mark TipTap `internalLink`) dans un contenu envoyé à un
// joueur : ceux qu'il ne peut pas suivre sont retirés, pour ne pas révéler
// l'existence d'un contenu caché. Le texte du lien, lui, reste.

import { ensureHeadingIds, extractHeadings } from "./headingIds.mjs";
import { stripGmOnlyContent } from "./stripGmOnlyContent.mjs";

const LINK_MARK_TYPE = "internalLink";

/** Identifiants des entrées Règles/Lore visées par les liens du document. */
export function collectEntryTargetIds(doc) {
    const ids = new Set();
    const walk = (node) => {
        for (const mark of node?.marks ?? []) {
            const { targetType, targetId } = mark.attrs ?? {};
            if (mark.type === LINK_MARK_TYPE && targetType !== "scenario" && targetId) ids.add(String(targetId));
        }
        if (Array.isArray(node?.content)) node.content.forEach(walk);
    };
    walk(doc);
    return [...ids];
}

/** Lien tel qu'un joueur peut le recevoir, ou null s'il doit disparaître. */
function playerLink(mark, entries) {
    const { targetType, targetId, headingId } = mark.attrs ?? {};
    const entry = targetType === "scenario" ? null : entries.get(String(targetId));
    if (!entry?.visibleToPlayers) return null;
    if (!headingId) return mark;

    const content = ensureHeadingIds(entry.content);
    const hasHeading = (doc) => extractHeadings(doc).some((h) => h.id === headingId);
    if (hasHeading(stripGmOnlyContent(content))) return mark;
    if (hasHeading(content)) return null; // titre dans un bloc MJ
    return { ...mark, attrs: { ...mark.attrs, headingId: null } }; // titre supprimé
}

/**
 * Retire du document les liens qu'un joueur ne peut pas suivre.
 * `entries` : Map id → { visibleToPlayers, content } des entrées visées,
 * limitées à la partie ; une entrée absente est inaccessible.
 */
export function stripInaccessibleLinks(doc, entries) {
    if (!doc || typeof doc !== "object") return doc;
    const node = { ...doc };
    if (Array.isArray(node.marks)) {
        const marks = node.marks
            .map((mark) => (mark.type === LINK_MARK_TYPE ? playerLink(mark, entries) : mark))
            .filter(Boolean);
        if (marks.length > 0) node.marks = marks;
        else delete node.marks;
    }
    if (Array.isArray(node.content)) node.content = node.content.map((child) => stripInaccessibleLinks(child, entries));
    return node;
}
