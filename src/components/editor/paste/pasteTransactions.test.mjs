import { test } from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/core";
import { Fragment, Slice } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { history, undo } from "@tiptap/pm/history";
import StarterKit from "@tiptap/starter-kit";
import { dispatchReflowedPaste, joinLines, linesFromSlice, linesFromText } from "./pasteTransactions.ts";

const schema = getSchema([StarterKit]);
const { paragraph, hardBreak, heading } = schema.nodes;
const bold = schema.marks.bold.create();
const p = (...content) => paragraph.create(null, content);
const open = (...nodes) => Slice.maxOpen(Fragment.from(nodes));
const texts = (parent) => Array.from({ length: parent.childCount }, (_, i) => parent.child(i).textContent);
const strings = (lines) => lines.map((l) => l.textBetween(0, l.size));

test("le texte brut garde ses lignes vides", () => {
    assert.deepEqual(strings(linesFromText("un \r\n\r\ndeux", schema, [])), ["un", "", "deux"]);
});

test("les paragraphes et retours forcés du HTML donnent des lignes", () => {
    const slice = open(p(schema.text("un"), hardBreak.create(), schema.text("deux")), p(), p(schema.text("trois")));
    assert.deepEqual(strings(linesFromSlice(slice)), ["un", "deux", "", "trois"]);
});

test("un contenu structuré ne donne pas de lignes", () => {
    assert.equal(linesFromSlice(open(heading.create({ level: 1 }, schema.text("Titre")), p(schema.text("un")))), null);
});

test("joint les lignes selon le plan et garde le gras", () => {
    const lines = [
        Fragment.from([schema.text("compte "), schema.text("précaution-", [bold])]),
        Fragment.from(schema.text("neusement", [bold])),
        Fragment.empty,
        Fragment.from(schema.text("ses clés peut-")),
        Fragment.from(schema.text("être.")),
        Fragment.from(schema.text("Fin.")),
    ];
    const slice = joinLines(lines, ["cut", "space", "glue", "paragraph"], schema);
    assert.deepEqual(texts(slice.content), ["compte précautionneusement ses clés peut-être.", "Fin."]);
    assert.equal(slice.content.firstChild.child(1).text, "précautionneusement");
    assert.equal(slice.content.firstChild.child(1).marks[0].type.name, "bold");
});

function pasted() {
    const doc = schema.nodes.doc.create(null, [p(schema.text("avant ")), p(schema.text("après"))]);
    const view = {
        state: EditorState.create({ doc, plugins: [history()] }),
        dispatch(tr) { this.state = this.state.apply(tr); },
    };
    view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, 7)));
    view.dispatch(view.state.tr.insertText("X"));
    dispatchReflowedPaste(view, open(p(schema.text("un")), p(schema.text("deux"))), open(p(schema.text("un deux"))));
    return view;
}

test("le collage donne la version recollée, curseur à la fin", () => {
    const { state } = pasted();
    assert.deepEqual(texts(state.doc), ["avant Xun deux", "après"]);
    assert.equal(state.selection.$from.parentOffset, "avant Xun deux".length);
});

test("Ctrl+Z rend le brut, puis l'état d'avant sans perdre la saisie", () => {
    const view = pasted();
    const dispatch = (tr) => view.dispatch(tr);
    undo(view.state, dispatch);
    assert.deepEqual(texts(view.state.doc), ["avant Xun", "deux", "après"]);
    undo(view.state, dispatch);
    assert.deepEqual(texts(view.state.doc), ["avant X", "après"]);
});
