import { test } from "node:test";
import assert from "node:assert/strict";
// Node exécute directement le TypeScript (type stripping).
import {
    groupNpcs,
    listCategories,
    matchesSearch,
    resolveCategory,
    sortNpcs,
} from "./npc-categories.ts";

const npc = (_id, npcName, npcCategory) => ({ _id, npcName, npcCategory });

test("matchesSearch ignore la casse et les accents", () => {
    assert.ok(matchesSearch(["Morgane", "Fée"], "fee"));
    assert.ok(matchesSearch(["Morgane", "Fée"], "MORG"));
    assert.ok(!matchesSearch(["Morgane", "Fée"], "troll"));
});

test("matchesSearch : une recherche vide accepte tout, un texte absent ne plante pas", () => {
    assert.ok(matchesSearch(["Morgane"], ""));
    assert.ok(matchesSearch([undefined], "   "));
    assert.ok(!matchesSearch([undefined], "x"));
});

test("sortNpcs trie par nom sans modifier l'entrée", () => {
    const input = [npc("1", "Zoé"), npc("2", "Éric"), npc("3", "anna")];
    assert.deepEqual(sortNpcs(input).map((n) => n.npcName), ["anna", "Éric", "Zoé"]);
    assert.deepEqual(input.map((n) => n._id), ["1", "2", "3"]);
});

test("groupNpcs trie les groupes et met les PNJ sans catégorie en dernier", () => {
    const groups = groupNpcs([
        npc("1", "Le Veilleur"),
        npc("2", "Mme Roux", "Humain"),
        npc("3", "Ombre", ""),
        npc("4", "Morgane", "Fée"),
        npc("5", "Inspecteur Moreau", "Humain"),
    ]);
    assert.deepEqual(
        groups.map((g) => [g.category, g.npcs.map((n) => n.npcName)]),
        [
            ["Fée", ["Morgane"]],
            ["Humain", ["Inspecteur Moreau", "Mme Roux"]],
            ["", ["Le Veilleur", "Ombre"]],
        ]
    );
});

test("listCategories trie, dédoublonne et ignore les vides", () => {
    assert.deepEqual(
        listCategories([npc("1", "a", "Troll"), npc("2", "b", "Fée"), npc("3", "c", "Troll"), npc("4", "d", ""), npc("5", "e")]),
        ["Fée", "Troll"]
    );
});

test("resolveCategory reprend l'orthographe existante quand seule la casse diffère", () => {
    const npcs = [npc("1", "Grumsh", "Troll"), npc("2", "Morgane", "Fée")];
    assert.equal(resolveCategory(" troll ", npcs), "Troll");
    assert.equal(resolveCategory("Trolls", npcs), "Trolls");
    assert.equal(resolveCategory("Fee", npcs), "Fee");
    assert.equal(resolveCategory("  ", npcs), "");
});

test("resolveCategory ignore la fiche en cours de modification", () => {
    const npcs = [npc("1", "Grumsh", "troll")];
    assert.equal(resolveCategory("Troll", npcs, "1"), "Troll");
    assert.equal(resolveCategory("Troll", npcs), "troll");
});
