import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_THEME, groupPagesByTheme, insertionIndex, movePage } from "./scenario-themes.ts";

const make = (...defs) => defs.map(([_id, ...tags], order) => ({ _id, order, tags }));
const ids = (pages) => pages.map((p) => p._id).join("");
const tagsOf = (pages, id) => pages.find((p) => p._id === id).tags;

test("groupPagesByTheme : sans thème d'abord, puis ordre alphabétique et numérique", () => {
    const groups = groupPagesByTheme(make(["a", "Acte 10"], ["b", "Acte 2"], ["c"], ["d", "Acte 2", "Acte 10"]));
    assert.deepEqual(
        groups.map((g) => [g.theme, ids(g.pages)]),
        [[NO_THEME, "c"], ["Acte 2", "bd"], ["Acte 10", "ad"]]
    );
});

test("groupPagesByTheme : section sans thème présente même vide, thème homonyme distinct", () => {
    const groups = groupPagesByTheme(make(["a", "Sans thème"]));
    assert.deepEqual(groups.map((g) => [g.theme, ids(g.pages)]), [[NO_THEME, ""], ["Sans thème", "a"]]);
});

test("groupPagesByTheme : un thème en double ne répète pas la page", () => {
    assert.equal(ids(groupPagesByTheme(make(["a", "X", "X"]))[1].pages), "a");
});

test("insertionIndex : avant, après, titre de section, soi-même", () => {
    assert.equal(insertionIndex(["a", "b"], "z", "b", false), 1);
    assert.equal(insertionIndex(["a", "b"], "z", "b", true), 2);
    assert.equal(insertionIndex(["a", "b"], "z", null, false), 0);
    assert.equal(insertionIndex(["a", "b", "c"], "a", "c", true), 2);
    assert.equal(insertionIndex(["a", "b", "c"], "b", "b", true), 1);
});

test("movePage : une page sans thème reçoit le thème, à l'endroit du dépôt", () => {
    const pages = make(["z"], ["a", "X"], ["n"], ["b", "X"]);
    const moved = movePage(pages, { pageId: "z", from: NO_THEME, to: "X", index: 1 });
    assert.equal(ids(moved), "aznb");
    assert.deepEqual(tagsOf(moved, "z"), ["X"]);
    assert.deepEqual(moved.map((p) => p.order), [0, 1, 2, 3]);
    assert.deepEqual(tagsOf(pages, "z"), []);
});

test("movePage : première et dernière positions", () => {
    const pages = make(["a", "X"], ["b", "X"], ["z"]);
    assert.equal(ids(movePage(pages, { pageId: "z", from: NO_THEME, to: "X", index: 0 })), "zab");
    assert.equal(ids(movePage(pages, { pageId: "a", from: "X", to: "X", index: 1 })), "baz");
});

test("movePage : le nouveau thème remplace l'ancien, les autres restent", () => {
    const pages = make(["a", "X", "Autre"], ["b", "Y"]);
    const moved = movePage(pages, { pageId: "a", from: "X", to: "Y", index: 1 });
    assert.deepEqual(tagsOf(moved, "a"), ["Y", "Autre"]);
    assert.equal(ids(moved), "ba");
});

test("movePage : pas de doublon si la page a déjà le thème d'arrivée", () => {
    const moved = movePage(make(["a", "X", "Y"], ["b", "Y"]), { pageId: "a", from: "X", to: "Y", index: 0 });
    assert.deepEqual(tagsOf(moved, "a"), ["Y"]);
});

test("movePage vers sans thème : retire le thème ; ordre inchangé s'il en reste d'autres", () => {
    const only = movePage(make(["a", "X"], ["b"]), { pageId: "a", from: "X", to: NO_THEME, index: 1 });
    assert.deepEqual(tagsOf(only, "a"), []);
    assert.equal(ids(only), "ba");
    const several = movePage(make(["a", "X", "Y"], ["b"]), { pageId: "a", from: "X", to: NO_THEME, index: 1 });
    assert.deepEqual(tagsOf(several, "a"), ["Y"]);
    assert.equal(ids(several), "ab");
});

test("movePage vers une section vide : l'ordre ne bouge pas", () => {
    const moved = movePage(make(["a", "X"], ["b", "X"]), { pageId: "b", from: "X", to: NO_THEME, index: 0 });
    assert.equal(ids(moved), "ab");
    assert.deepEqual(tagsOf(moved, "b"), []);
});

test("movePage : même tableau si rien ne change ou si la page n'existe plus", () => {
    const pages = make(["a", "X"], ["n"], ["b", "X"]);
    assert.equal(movePage(pages, { pageId: "b", from: "X", to: "X", index: 1 }), pages);
    assert.equal(movePage(pages, { pageId: "?", from: "X", to: NO_THEME, index: 0 }), pages);
});
