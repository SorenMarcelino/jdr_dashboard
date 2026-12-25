import { test } from "node:test";
import assert from "node:assert/strict";
import { collectEntryTargetIds, stripInaccessibleLinks } from "../../utils/playerLinks.mjs";

const link = (attrs) => ({ type: "internalLink", attrs });
const linked = (attrs, extra = []) => ({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "ici", marks: [...extra, link(attrs)] }] }],
});
const h = (text, id) => ({ type: "heading", attrs: { level: 2, id }, content: [{ type: "text", text }] });
const entry = (content = [], visibleToPlayers = true) => ({ visibleToPlayers, content: { type: "doc", content } });
const marksOf = (doc) => doc.content[0].content[0].marks;

test("un lien vers une entrée visible est gardé", () => {
    const attrs = { targetType: "lore", targetId: "e1", headingId: null };
    assert.deepEqual(marksOf(stripInaccessibleLinks(linked(attrs), new Map([["e1", entry()]]))), [link(attrs)]);
});

test("un lien vers un scénario est retiré, le texte et les autres marques restent", () => {
    const out = stripInaccessibleLinks(linked({ targetType: "scenario", targetId: "p1" }, [{ type: "bold" }]), new Map());
    assert.equal(out.content[0].content[0].text, "ici");
    assert.deepEqual(marksOf(out), [{ type: "bold" }]);
});

test("un lien vers une entrée masquée est retiré", () => {
    const out = stripInaccessibleLinks(linked({ targetType: "rule", targetId: "e1" }), new Map([["e1", entry([], false)]]));
    assert.equal(marksOf(out), undefined);
});

test("un lien vers une entrée absente est retiré", () => {
    assert.equal(marksOf(stripInaccessibleLinks(linked({ targetType: "rule", targetId: "e1" }), new Map())), undefined);
});

test("un lien vers un titre placé dans un bloc MJ est retiré", () => {
    const target = entry([{ type: "gmOnlyBlock", content: [h("Secret", "s")] }]);
    const out = stripInaccessibleLinks(linked({ targetType: "lore", targetId: "e1", headingId: "s" }), new Map([["e1", target]]));
    assert.equal(marksOf(out), undefined);
});

test("un lien vers un titre visible garde son ancre", () => {
    const attrs = { targetType: "lore", targetId: "e1", headingId: "v" };
    const out = stripInaccessibleLinks(linked(attrs), new Map([["e1", entry([h("Visible", "v")])]]));
    assert.deepEqual(marksOf(out), [link(attrs)]);
});

test("un titre supprimé laisse un lien vers la page, sans son ancien identifiant", () => {
    const out = stripInaccessibleLinks(linked({ targetType: "lore", targetId: "e1", headingId: "vieux" }), new Map([["e1", entry()]]));
    assert.deepEqual(marksOf(out), [link({ targetType: "lore", targetId: "e1", headingId: null })]);
});

test("collectEntryTargetIds liste les entrées visées, sans doublon ni scénario", () => {
    const doc = { type: "doc", content: [
        ...linked({ targetType: "lore", targetId: "e1" }).content,
        ...linked({ targetType: "rule", targetId: "e1" }).content,
        ...linked({ targetType: "scenario", targetId: "p1" }).content,
    ] };
    assert.deepEqual(collectEntryTargetIds(doc), ["e1"]);
});
