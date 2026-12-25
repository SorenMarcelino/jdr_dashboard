import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLinkGroups, findLinkTarget, linkHref, linkTargetFromElement } from "./internal-links.ts";

const h = (id, text) => ({ id, text, level: 2 });
const index = {
    scenarios: [
        { _id: "s1", title: "Un", pages: [{ _id: "p1", title: "Intro", headings: [h("port", "Le port")] }] },
        {
            _id: "s2",
            title: "Deux",
            pages: [
                { _id: "p2", title: "Chapitre 2", headings: [h("tav", "La taverne"), h("quai", "Le quai")] },
                { _id: "p3", title: "Épilogue", headings: [h("fin", "Fin")] },
            ],
        },
    ],
    lore: [{ _id: "l1", title: "Ville", headings: [h("aub", "Tavernes")] }],
    rule: [{ _id: "r1", title: "Combat", headings: [] }],
};
const current = { targetType: "scenario", targetId: "p2", scenarioId: "s2" };
const live = [h("tav", "La taverne"), h("new", "Nouveau")];
const el = (attrs) => ({ getAttribute: (name) => attrs[name] ?? null });

test("linkHref mène à la section de la cible, avec ou sans ancre", () => {
    assert.equal(linkHref("g", { targetType: "scenario", targetId: "p", scenarioId: "s", headingId: "t" }), "/game/g/scenario/s?page=p#t");
    assert.equal(linkHref("g", { targetType: "rule", targetId: "e", scenarioId: null, headingId: null }), "/game/g/rules?entry=e");
    assert.equal(linkHref("g", { targetType: "lore", targetId: "e", scenarioId: null, headingId: null }), "/game/g/lore?entry=e");
});

test("un nouveau lien est lu depuis le DOM", () => {
    const attrs = { "data-internal-link": "e", "data-target-type": "lore", "data-heading-id": "t" };
    assert.deepEqual(linkTargetFromElement(el(attrs), null), { targetType: "lore", targetId: "e", scenarioId: null, headingId: "t" });
});

test("les anciens liens sont lus comme des liens sans titre", () => {
    assert.deepEqual(linkTargetFromElement(el({ "data-page-link": "p" }), "s"), { targetType: "scenario", targetId: "p", scenarioId: "s", headingId: null });
    assert.deepEqual(linkTargetFromElement(el({ "data-knowledge-ref": "e", "data-entry-type": "rule" }), "s"), { targetType: "rule", targetId: "e", scenarioId: null, headingId: null });
    assert.equal(linkTargetFromElement(el({}), "s"), null);
});

test("sans recherche : page courante, scénario courant, autres scénarios, lore, règles", () => {
    const groups = buildLinkGroups(index, "", current, live);
    assert.deepEqual(groups.map((g) => [g.kind, g.title]), [["current", null], ["scenario", "Deux"], ["scenario", "Un"], ["lore", null], ["rule", null]]);
});

test("la page courante montre ses titres en direct et n'est pas répétée", () => {
    const groups = buildLinkGroups(index, "", current, live);
    assert.deepEqual(groups[0].docs[0].headings.map((x) => x.id), ["tav", "new"]);
    assert.deepEqual(groups[1].docs.map((d) => d.target.targetId), ["p3"]);
});

test("la recherche ignore casse et accents et ne garde que les titres trouvés", () => {
    assert.deepEqual(buildLinkGroups(index, "EPILOGUE", current, live).map((g) => g.docs[0].title), ["Épilogue"]);
    const groups = buildLinkGroups(index, "tavern", current, live);
    assert.deepEqual(groups.map((g) => [g.kind, g.docs[0].headings.map((x) => x.id)]), [["current", ["tav"]], ["lore", ["aub"]]]);
});

test("une page trouvée par son nom montre tous ses titres", () => {
    assert.deepEqual(buildLinkGroups(index, "ville", current, live)[0].docs[0].headings.map((x) => x.id), ["aub"]);
});

test("findLinkTarget donne la page et le titre actuels, ou null si la page a disparu", () => {
    const found = findLinkTarget(index, { targetType: "scenario", targetId: "p1", scenarioId: "s1", headingId: "port" });
    assert.deepEqual([found.title, found.heading], ["Intro", "Le port"]);
    assert.equal(findLinkTarget(index, { targetType: "lore", targetId: "l1", scenarioId: null, headingId: "parti" }).heading, null);
    assert.equal(findLinkTarget(index, { targetType: "lore", targetId: "x", scenarioId: null, headingId: null }), null);
});
