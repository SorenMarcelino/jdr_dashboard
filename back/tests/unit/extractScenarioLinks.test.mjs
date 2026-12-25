import { test } from "node:test";
import assert from "node:assert/strict";
import { extractScenarioLinks } from "../../utils/extractScenarioLinks.mjs";

const doc = (type, attrs) => ({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "ici", marks: [{ type, attrs }] }] }],
});
const source = { scenarioId: "s1", pageId: "p1" };
const internal = (attrs) => extractScenarioLinks(doc("internalLink", { targetType: "scenario", scenarioId: "s1", ...attrs }), source);

test("les anciens liens de page sont toujours extraits", () => {
    assert.deepEqual(extractScenarioLinks(doc("scenarioPageLink", { pageId: "p2" }), source), [{ targetPageId: "p2", label: "ici" }]);
});

test("un nouveau lien vers une autre page du scénario est extrait", () => {
    assert.deepEqual(internal({ targetId: "p2" }), [{ targetPageId: "p2", label: "ici" }]);
});

test("un lien interne à la page est ignoré", () => {
    assert.deepEqual(internal({ targetId: "p1" }), []);
});

test("un lien vers un autre scénario est ignoré", () => {
    assert.deepEqual(internal({ targetId: "p2", scenarioId: "s2" }), []);
});

test("un lien vers le lore est ignoré", () => {
    assert.deepEqual(internal({ targetId: "e1", targetType: "lore", scenarioId: null }), []);
});
