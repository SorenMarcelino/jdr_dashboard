import { test } from "node:test";
import assert from "node:assert/strict";
import { stripGmOnlyContent } from "../../utils/stripGmOnlyContent.mjs";

const p = (text) => ({ type: "paragraph", content: [{ type: "text", text }] });
const gm = (...content) => ({ type: "gmOnlyBlock", attrs: { color: null, emoji: null, label: null }, content });

test("removes top-level GM-only blocks and keeps the rest", () => {
    const doc = { type: "doc", content: [p("public"), gm(p("secret")), p("fin")] };
    assert.deepEqual(stripGmOnlyContent(doc), { type: "doc", content: [p("public"), p("fin")] });
});

test("removes GM-only blocks nested in other nodes", () => {
    const doc = {
        type: "doc",
        content: [{ type: "blockquote", content: [p("cité"), gm(p("secret"))] }],
    };
    assert.deepEqual(stripGmOnlyContent(doc), {
        type: "doc",
        content: [{ type: "blockquote", content: [p("cité")] }],
    });
});

test("fills a container emptied by the removal with an empty paragraph", () => {
    const cell = { type: "tableCell", attrs: { colspan: 1 }, content: [gm(p("secret"))] };
    const doc = { type: "doc", content: [{ type: "table", content: [{ type: "tableRow", content: [cell] }] }] };
    const stripped = stripGmOnlyContent(doc);
    assert.deepEqual(stripped.content[0].content[0].content[0], {
        type: "tableCell",
        attrs: { colspan: 1 },
        content: [{ type: "paragraph" }],
    });
});

test("a document made only of GM-only blocks becomes an empty paragraph", () => {
    const doc = { type: "doc", content: [gm(p("a")), gm(p("b"))] };
    assert.deepEqual(stripGmOnlyContent(doc), { type: "doc", content: [{ type: "paragraph" }] });
});

test("leaves an already empty document and leaf nodes untouched", () => {
    assert.deepEqual(stripGmOnlyContent({ type: "doc", content: [] }), { type: "doc", content: [] });
    assert.deepEqual(stripGmOnlyContent(p("texte")), p("texte"));
});

test("does not mutate the original document", () => {
    const doc = { type: "doc", content: [p("public"), gm(p("secret"))] };
    const copy = structuredClone(doc);
    stripGmOnlyContent(doc);
    assert.deepEqual(doc, copy);
});

test("tolerates missing or malformed content", () => {
    assert.equal(stripGmOnlyContent(null), null);
    assert.equal(stripGmOnlyContent(undefined), undefined);
    assert.deepEqual(stripGmOnlyContent({ type: "doc" }), { type: "doc" });
});
