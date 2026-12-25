import { Fragment, Slice, type Mark, type Node, type Schema } from "@tiptap/pm/model";
import { Selection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { ReplaceStep } from "@tiptap/pm/transform";
import type { LineJoint } from "./reflowLines";

// Une ligne est un contenu de paragraphe fait de texte seul ; une ligne vide
// est un fragment vide.

export const lineText = (line: Fragment): string => line.textBetween(0, line.size);

export function linesFromText(text: string, schema: Schema, marks: readonly Mark[]): Fragment[] {
    return text.split(/\r\n?|\n/).map((raw) => {
        const line = raw.trim();
        return line ? Fragment.from(schema.text(line, marks)) : Fragment.empty;
    });
}

/** Lignes d'un collage HTML, ou null s'il contient autre chose que des paragraphes de texte. */
export function linesFromSlice(slice: Slice): Fragment[] | null {
    const lines: Fragment[] = [];
    let plain = true;
    slice.content.forEach((block) => {
        if (block.type.name !== "paragraph") {
            plain = false;
            return;
        }
        let current: Node[] = [];
        block.forEach((child) => {
            if (child.isText) current.push(child);
            else if (child.type.name === "hardBreak") {
                lines.push(Fragment.fromArray(current));
                current = [];
            } else plain = false;
        });
        lines.push(Fragment.fromArray(current));
    });
    return plain ? lines : null;
}

function trimLine(line: Fragment): Fragment {
    const text = lineText(line);
    const start = text.length - text.trimStart().length;
    return line.cut(start, Math.max(start, text.trimEnd().length));
}

/** Assemble les lignes non vides selon les liaisons de `planReflow`. */
export function joinLines(lines: Fragment[], joints: LineJoint[], schema: Schema): Slice {
    const [first, ...rest] = lines.map(trimLine).filter((line) => line.size > 0);
    const paragraphs = [first];
    rest.forEach((line, i) => {
        const joint = joints[i];
        if (joint === "paragraph") {
            paragraphs.push(line);
            return;
        }
        let left = paragraphs[paragraphs.length - 1];
        if (joint === "cut") left = left.cut(0, left.size - 1);
        if (joint === "space") {
            // L'espace ne prend la mise en forme que si elle continue.
            const marks = left.lastChild?.marks ?? [];
            const continues = line.firstChild?.marks.every((m) => m.isInSet(marks)) && line.firstChild.marks.length === marks.length;
            left = left.append(Fragment.from(schema.text(" ", continues ? marks : [])));
        }
        paragraphs[paragraphs.length - 1] = left.append(line);
    });
    return Slice.maxOpen(Fragment.fromArray(paragraphs.map((content) => schema.nodes.paragraph.create(null, content))));
}

type PasteView = { readonly state: EditorState; dispatch: (tr: Transaction) => void };

/** Transforme `tr.doc` en `target` en ne remplaçant que ce qui diffère. */
function replaceWithDoc(tr: Transaction, target: Node): void {
    const start = tr.doc.content.findDiffStart(target.content);
    const end = tr.doc.content.findDiffEnd(target.content);
    if (start === null || !end) return;
    const overlap = Math.max(0, start - Math.min(end.a, end.b));
    const step = new ReplaceStep(start, end.a + overlap, target.slice(start, end.b + overlap));
    const result = step.apply(tr.doc);
    if (result.doc?.eq(target)) tr.step(step);
    else tr.replaceWith(0, tr.doc.content.size, target.content);
}

/**
 * Colle le contenu brut, puis le remplace par sa version recollée. Deux étapes
 * d'historique distinctes : Ctrl+Z rend le brut, puis retire le collage.
 */
export function dispatchReflowedPaste(view: PasteView, raw: Slice, reflowed: Slice): void {
    const wanted = view.state.tr.replaceSelection(reflowed);

    view.dispatch(
        closeHistory(view.state.tr.replaceSelection(raw)).setMeta("paste", true).setMeta("uiEvent", "paste")
    );

    const tr = view.state.tr;
    replaceWithDoc(tr, wanted.doc);
    tr.setSelection(Selection.fromJSON(tr.doc, wanted.selection.toJSON()));
    view.dispatch(closeHistory(tr).scrollIntoView());
}
