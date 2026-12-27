import { test } from "node:test";
import assert from "node:assert/strict";
import {
    NO_THEME,
    groupPagesByTheme,
    insertionIndex,
    movePage,
    moveTheme,
    nextThemeOrder,
    orderThemes,
} from "./scenario-themes.ts";

const make = (...defs) => defs.map(([_id, ...tags], order) => ({ _id, order, tags }));
const ids = (pages) => pages.map((p) => p._id).join("");
const tagsOf = (pages, id) => pages.find((p) => p._id === id).tags;

test("orderThemes : ordre enregistré, puis les autres selon l'ordre des pages", () => {
    const pages = make(["a", "Lyon"], ["b", "Paris"], ["c"], ["d", "Berlin", "Paris"]);
    assert.deepEqual(orderThemes(pages, []), ["Lyon", "Paris", "Berlin"]);
    assert.deepEqual(orderThemes(pages, ["Berlin", "Disparu"]), ["Berlin", "Lyon", "Paris"]);
});

test("nextThemeOrder : un nouveau thème va en bas, même sur la première page", () => {
    const before = make(["a"], ["b", "Paris"], ["c", "Lyon"]);
    const after = make(["a", "Arrivée"], ["b", "Paris"], ["c", "Lyon"]);
    assert.deepEqual(nextThemeOrder(before, after, []), ["Paris", "Lyon", "Arrivée"]);
    assert.deepEqual(nextThemeOrder(before, after, ["Lyon", "Paris"]), ["Lyon", "Paris", "Arrivée"]);
});

test("nextThemeOrder : déplacer une page ne déplace pas les sections", () => {
    const before = make(["a", "Paris"], ["b", "Lyon"]);
    const after = make(["b", "Lyon"], ["a", "Paris"]);
    assert.deepEqual(nextThemeOrder(before, after, []), ["Paris", "Lyon"]);
});

test("nextThemeOrder : un thème vidé disparaît, et revient en bas s'il est recréé", () => {
    const full = make(["a", "Paris"], ["b", "Lyon"]);
    const without = make(["a"], ["b", "Lyon"]);
    assert.deepEqual(nextThemeOrder(full, without, ["Paris", "Lyon"]), ["Lyon"]);
    assert.deepEqual(nextThemeOrder(without, full, ["Paris", "Lyon"]), ["Lyon", "Paris"]);
});

test("moveTheme : change la place d'un thème, même tableau si rien ne change", () => {
    const themes = ["A", "B", "C"];
    assert.deepEqual(moveTheme(themes, "C", 0), ["C", "A", "B"]);
    assert.deepEqual(moveTheme(themes, "A", 2), ["B", "C", "A"]);
    assert.equal(moveTheme(themes, "B", 1), themes);
    assert.equal(moveTheme(themes, "?", 0), themes);
});

test("groupPagesByTheme : sans thème d'abord, puis les thèmes dans l'ordre donné", () => {
    const pages = make(["a", "Paris"], ["b", "Lyon"], ["c"], ["d", "Lyon", "Paris"]);
    assert.deepEqual(
        groupPagesByTheme(pages, ["Paris", "Lyon"]).map((g) => [g.theme, ids(g.pages)]),
        [[NO_THEME, "c"], ["Paris", "ad"], ["Lyon", "bd"]]
    );
});

test("groupPagesByTheme : section sans thème présente même vide, thème homonyme distinct", () => {
    const groups = groupPagesByTheme(make(["a", "Sans thème"]), ["Sans thème"]);
    assert.deepEqual(groups.map((g) => [g.theme, ids(g.pages)]), [[NO_THEME, ""], ["Sans thème", "a"]]);
});

test("groupPagesByTheme : un thème en double ne répète pas la page", () => {
    const pages = make(["a", "X", "X"]);
    assert.deepEqual(groupPagesByTheme(pages, orderThemes(pages, [])).map((g) => ids(g.pages)), ["", "a"]);
});

test("insertionIndex : avant, après, haut ou bas de section, soi-même", () => {
    assert.equal(insertionIndex(["a", "b"], "z", "b", false), 1);
    assert.equal(insertionIndex(["a", "b"], "z", "b", true), 2);
    assert.equal(insertionIndex(["a", "b"], "z", null, false), 0);
    assert.equal(insertionIndex(["a", "z", "b"], "z", null, true), 2);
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
