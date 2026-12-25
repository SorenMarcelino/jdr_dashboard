import { Mark, mergeAttributes } from "@tiptap/core";

const dataAttribute = (name: string) => ({
    default: null,
    parseHTML: (element: HTMLElement) => element.getAttribute(name),
    renderHTML: () => ({}),
});

/**
 * Lien vers une page de scénario, une règle ou un point de lore, ou vers un de
 * leurs titres. Ne contient aucun nom de cible : il serait périmé après un
 * renommage. Le serveur retire ceux qu'un joueur ne peut pas suivre
 * (back/utils/playerLinks.mjs).
 */
export const InternalLinkMark = Mark.create({
    name: "internalLink",
    // Écrire juste après un lien ne le prolonge pas.
    inclusive: false,

    addAttributes() {
        return {
            targetType: dataAttribute("data-target-type"),
            targetId: dataAttribute("data-internal-link"),
            scenarioId: dataAttribute("data-scenario-id"),
            headingId: dataAttribute("data-heading-id"),
        };
    },

    parseHTML() {
        return [{ tag: "span[data-internal-link]" }];
    },

    renderHTML({ mark, HTMLAttributes }) {
        const { targetType, targetId, scenarioId, headingId } = mark.attrs;
        return [
            "span",
            mergeAttributes(HTMLAttributes, {
                "data-internal-link": targetId,
                "data-target-type": targetType,
                ...(scenarioId ? { "data-scenario-id": scenarioId } : {}),
                ...(headingId ? { "data-heading-id": headingId } : {}),
                class:
                    targetType === "scenario"
                        ? "scenario-page-link"
                        : `scenario-knowledge-ref scenario-knowledge-ref-${targetType === "lore" ? "lore" : "rule"}`,
            }),
            0,
        ];
    },
});
