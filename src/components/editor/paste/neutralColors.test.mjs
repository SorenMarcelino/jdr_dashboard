import { test } from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/core";
import { Fragment, Slice } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import { isNeutralColor, stripNeutralColors } from "./neutralColors.ts";

test("noir, blanc et gris sont neutres", () => {
    for (const c of ["#000", "#FFFFFF", "#1f1f1fff", "black", "windowtext", "DimGray", "rgb(0, 0, 0)", "rgb(55, 53, 47)", "rgba(20 20 20 / 80%)"])
        assert.equal(isNeutralColor(c), true, c);
});

test("les vraies couleurs ne sont pas neutres", () => {
    for (const c of ["#ef4444", "#2F5496", "red", "rgb(212, 76, 71)", "", null])
        assert.equal(isNeutralColor(c), false, String(c));
});

test("retire les couleurs neutres du contenu et garde le reste", () => {
    const schema = getSchema([StarterKit, TextStyle, Color]);
    const colored = (text, color) =>
        schema.text(text, [schema.marks.bold.create(), schema.marks.textStyle.create({ color })]);
    const slice = new Slice(
        Fragment.from(schema.nodes.blockquote.create(null, schema.nodes.paragraph.create(null, [colored("noir", "#000000"), colored("rouge", "#ef4444")]))),
        2, 2
    );
    const out = stripNeutralColors(slice);
    const [black, red] = out.content.firstChild.firstChild.children;
    assert.deepEqual(black.marks.map((m) => m.type.name), ["bold"]);
    assert.equal(red.marks.find((m) => m.type.name === "textStyle").attrs.color, "#ef4444");
    assert.deepEqual([out.openStart, out.openEnd], [2, 2]);
});
