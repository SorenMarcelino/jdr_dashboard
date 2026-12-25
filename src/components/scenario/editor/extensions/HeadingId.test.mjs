import { test } from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/core";
import { EditorState } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { HeadingId } from "./HeadingId.ts";

const schema = getSchema([StarterKit, HeadingId]);
const heading = (text, id) => schema.nodes.heading.create({ level: 2, id }, text ? schema.text(text) : null);
const stateWith = (...nodes) =>
    EditorState.create({ doc: schema.nodes.doc.create(null, nodes), plugins: HeadingId.config.addProseMirrorPlugins() });
const ids = (state) => {
    const out = [];
    state.doc.descendants((n) => { if (n.type.name === "heading") out.push(n.attrs.id); });
    return out;
};

test("renommer un titre ne change pas son identifiant", () => {
    const state = stateWith(heading("Taverne", "taverne"));
    assert.deepEqual(ids(state.apply(state.tr.insertText("Vieille ", 1))), ["taverne"]);
});

test("un titre sans identifiant en reçoit un", () => {
    const state = stateWith(heading("Taverne", null));
    assert.match(ids(state.apply(state.tr.insertText("x", 1)))[0], /^h-[a-z0-9]+$/);
});

test("un titre coupé en deux garde l'identifiant sur la première moitié", () => {
    const state = stateWith(heading("Taverne", "t"));
    const [first, second] = ids(state.apply(state.tr.split(4)));
    assert.equal(first, "t");
    assert.match(second, /^h-/);
});
