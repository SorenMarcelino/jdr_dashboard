import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { stripNeutralColors } from "./neutralColors";
import { dispatchReflowedPaste, joinLines, lineText, linesFromSlice, linesFromText } from "./pasteTransactions";
import { planReflow } from "./reflowLines";

// Marque posée par ProseMirror sur ce qui est copié depuis un éditeur.
const isInternal = (html: string) => html.includes("data-pm-slice");

/**
 * Nettoie ce qui est collé depuis l'extérieur : les lignes d'un PDF sont
 * recollées en paragraphes (Ctrl+Z rend le collage brut) et les couleurs de
 * texte neutres sont retirées. Un copier-coller interne n'est jamais modifié,
 * pour garder liens, références et blocs « MJ uniquement ».
 */
export const PasteCleanup = Extension.create({
    name: "pasteCleanup",

    addProseMirrorPlugins() {
        // transformPasted ne connaît pas l'origine du contenu (et sert aussi au
        // glisser-déposer) : transformPastedHTML, appelé juste avant, la note.
        let externalHtml = false;
        let pastedAsText = false;

        return [
            new Plugin({
                key: new PluginKey("pasteCleanup"),
                props: {
                    transformPastedHTML: (html) => {
                        externalHtml = !isInternal(html);
                        return html;
                    },
                    transformPasted: (slice, _view, plain) => {
                        pastedAsText = plain;
                        const clean = externalHtml && !plain;
                        externalHtml = false;
                        return clean ? stripNeutralColors(slice) : slice;
                    },
                    handlePaste: (view, event, slice) => {
                        const { selection, schema } = view.state;
                        const data = event.clipboardData;
                        if (!data || !(selection instanceof TextSelection)) return false;
                        if (selection.$from.parent.type.spec.code || isInternal(data.getData("text/html"))) return false;

                        // Le texte brut est relu à la source : ProseMirror en a
                        // déjà retiré les lignes vides.
                        const lines = pastedAsText
                            ? linesFromText(data.getData("text/plain"), schema, selection.$from.marks())
                            : linesFromSlice(slice);
                        const joints = lines && planReflow(lines.map(lineText));
                        if (!lines || !joints) return false;

                        dispatchReflowedPaste(view, slice, joinLines(lines, joints, schema));
                        return true;
                    },
                },
            }),
        ];
    },
});
