// Identifiants des titres (nœuds TipTap `heading`), cibles des liens internes.
//
// L'éditeur donne un identifiant à chaque titre et ne le change plus ensuite.
// Les contenus plus anciens n'en ont pas toujours : on les complète à la
// lecture, de façon déterministe, pour que la page, l'index des cibles et la
// vue joueur donnent le même. Il est enregistré à la prochaine sauvegarde.

function textOf(node) {
    if (typeof node?.text === "string") return node.text;
    return Array.isArray(node?.content) ? node.content.map(textOf).join("") : "";
}

function walkHeadings(node, visit) {
    if (!node || typeof node !== "object") return;
    if (node.type === "heading") visit(node);
    if (Array.isArray(node.content)) node.content.forEach((child) => walkHeadings(child, visit));
}

function slugify(text) {
    return (
        text
            .toLowerCase()
            .trim()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9\s-]/g, "")
            .replace(/\s+/g, "-")
            .slice(0, 60) || "section"
    );
}

/** Copie du document où chaque titre non vide a un identifiant unique. */
export function ensureHeadingIds(doc) {
    if (!doc || typeof doc !== "object") return doc;

    const used = new Set();
    walkHeadings(doc, (heading) => heading.attrs?.id && used.add(heading.attrs.id));
    const seen = new Set();

    const copy = structuredClone(doc);
    walkHeadings(copy, (heading) => {
        const id = heading.attrs?.id;
        if (id && !seen.has(id)) {
            seen.add(id);
            return;
        }
        const text = textOf(heading);
        if (!text) return;
        const base = slugify(text);
        let slug = base;
        for (let i = 2; used.has(slug); i += 1) slug = `${base}-${i}`;
        used.add(slug);
        seen.add(slug);
        heading.attrs = { ...heading.attrs, id: slug };
    });
    return copy;
}

/** Titres non vides du document, dans l'ordre : { id, level, text }. */
export function extractHeadings(doc) {
    const headings = [];
    walkHeadings(doc, (heading) => {
        const text = textOf(heading);
        if (text) headings.push({ id: heading.attrs?.id ?? null, level: heading.attrs?.level ?? 1, text });
    });
    return headings;
}
