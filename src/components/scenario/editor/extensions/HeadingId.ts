import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

function newHeadingId(): string {
    return `h-${Math.random().toString(36).slice(2, 12).padEnd(10, "0")}`;
}

/**
 * Identifiant des titres, cible des liens internes. Donné une fois pour
 * toutes : renommer un titre ne casse pas les liens qui y mènent. Seul un
 * titre sans identifiant, ou qui répète celui d'un titre précédent (titre coupé
 * en deux, copié-collé), en reçoit un nouveau. Les contenus plus anciens sont
 * complétés par le serveur (back/utils/headingIds.mjs).
 */
export const HeadingId = Extension.create({
    name: "headingId",

    addGlobalAttributes() {
        return [
            {
                types: ["heading"],
                attributes: {
                    id: {
                        default: null,
                        parseHTML: (element: HTMLElement) => element.getAttribute("id"),
                        renderHTML: (attributes: { id?: string | null }) =>
                            attributes.id ? { id: attributes.id } : {},
                    },
                },
            },
        ];
    },

    addProseMirrorPlugins() {
        return [
            new Plugin({
                key: new PluginKey("headingId"),
                appendTransaction: (transactions, _oldState, newState) => {
                    const docChanged = transactions.some((tr) => tr.docChanged);
                    if (!docChanged) return null;

                    const seen = new Set<string>();
                    let tr = newState.tr;
                    let modified = false;

                    newState.doc.descendants((node, pos) => {
                        if (node.type.name !== "heading") return;
                        const id = node.attrs.id as string | null;
                        if (id && !seen.has(id)) {
                            seen.add(id);
                            return;
                        }
                        if (!id && !node.textContent) return;
                        const fresh = newHeadingId();
                        seen.add(fresh);
                        tr = tr.setNodeAttribute(pos, "id", fresh);
                        modified = true;
                    });

                    return modified ? tr : null;
                },
            }),
        ];
    },
});
