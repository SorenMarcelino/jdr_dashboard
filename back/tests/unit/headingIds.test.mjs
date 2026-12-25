import { test } from "node:test";
import assert from "node:assert/strict";
import { ensureHeadingIds, extractHeadings } from "../../utils/headingIds.mjs";

const h = (text, id, level = 2) => ({
    type: "heading",
    attrs: { level, ...(id === undefined ? {} : { id }) },
    content: text ? [{ type: "text", text }] : [],
});
const doc = (...content) => ({ type: "doc", content });
const gm = (...content) => ({ type: "gmOnlyBlock", content });
const ids = (d) => extractHeadings(d).map((x) => x.id);

test("un titre sans identifiant reçoit le slug de son texte", () => {
    assert.deepEqual(ids(ensureHeadingIds(doc(h("L'Épée brisée")))), ["lepee-brisee"]);
});

test("un identifiant existant est gardé même si le texte a changé", () => {
    assert.deepEqual(ids(ensureHeadingIds(doc(h("Nouveau nom", "ancien-nom")))), ["ancien-nom"]);
});

test("un slug calculé ne prend jamais un identifiant déjà utilisé plus loin", () => {
    assert.deepEqual(ids(ensureHeadingIds(doc(h("Taverne"), h("Autre", "taverne")))), ["taverne-2", "taverne"]);
});

test("un identifiant en double est remplacé sur le second titre", () => {
    assert.deepEqual(ids(ensureHeadingIds(doc(h("A", "x"), h("B", "x")))), ["x", "b"]);
});

test("les titres des blocs MJ comptent, et le document d'origine n'est pas modifié", () => {
    const source = doc(gm(h("Secret")), h("Secret"));
    const copy = structuredClone(source);
    assert.deepEqual(ids(ensureHeadingIds(source)), ["secret", "secret-2"]);
    assert.deepEqual(source, copy);
});

test("un contenu vide ou absent est rendu tel quel", () => {
    assert.equal(ensureHeadingIds(null), null);
    assert.deepEqual(ensureHeadingIds({ type: "doc" }), { type: "doc" });
    assert.deepEqual(extractHeadings(null), []);
});

test("extractHeadings donne niveau et texte, sans les titres vides", () => {
    assert.deepEqual(extractHeadings(doc(h("Un", "un", 1), h("", "vide"))), [{ id: "un", level: 1, text: "Un" }]);
});
