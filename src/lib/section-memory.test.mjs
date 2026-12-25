import { test } from "node:test";
import assert from "node:assert/strict";
// Node exécute directement le TypeScript (type stripping).
import {
    MAX_SCROLL_POSITIONS,
    forgetScenario,
    getKnowledgeEntry,
    getScrollPosition,
    getLastScenario,
    getScenarioMode,
    getScenarioPage,
    pickRemembered,
    rememberKnowledgeEntry,
    rememberScenario,
    rememberScenarioMode,
    rememberScenarioPage,
    rememberScrollPosition,
} from "./section-memory.ts";

function memoryStorage() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        removeItem: (k) => map.delete(k),
    };
}

test("remembers the last scenario per game", () => {
    const s = memoryStorage();
    assert.equal(getLastScenario("g1", s), null);
    rememberScenario("g1", "sA", s);
    rememberScenario("g2", "sB", s);
    assert.equal(getLastScenario("g1", s), "sA");
    assert.equal(getLastScenario("g2", s), "sB");
});

test("remembers the last page per scenario", () => {
    const s = memoryStorage();
    rememberScenarioPage("g1", "sA", "p3", s);
    rememberScenarioPage("g1", "sB", "p9", s);
    assert.equal(getScenarioPage("g1", "sA", s), "p3");
    assert.equal(getScenarioPage("g1", "sB", s), "p9");
});

test("forgetScenario clears it only if it is the last one, and always clears its page", () => {
    const s = memoryStorage();
    rememberScenario("g1", "sA", s);
    rememberScenarioPage("g1", "sA", "p3", s);
    rememberScenarioPage("g1", "sB", "p9", s);

    forgetScenario("g1", "sB", s);
    assert.equal(getLastScenario("g1", s), "sA");
    assert.equal(getScenarioPage("g1", "sB", s), null);

    forgetScenario("g1", "sA", s);
    assert.equal(getLastScenario("g1", s), null);
    assert.equal(getScenarioPage("g1", "sA", s), null);
});

test("rules and lore are remembered separately", () => {
    const s = memoryStorage();
    rememberKnowledgeEntry("g1", "rule", "r1", s);
    rememberKnowledgeEntry("g1", "lore", "l1", s);
    assert.equal(getKnowledgeEntry("g1", "rule", s), "r1");
    assert.equal(getKnowledgeEntry("g1", "lore", s), "l1");
    assert.equal(getKnowledgeEntry("g2", "rule", s), null);
});

test("no storage or a throwing storage falls back silently", () => {
    const throwing = {
        getItem: () => { throw new Error("denied"); },
        setItem: () => { throw new Error("quota"); },
        removeItem: () => { throw new Error("denied"); },
    };
    for (const s of [null, throwing]) {
        assert.doesNotThrow(() => rememberScenario("g1", "sA", s));
        assert.equal(getLastScenario("g1", s), null);
        assert.doesNotThrow(() => forgetScenario("g1", "sA", s));
    }
});

test("pickRemembered keeps the remembered item only if it still exists", () => {
    const items = [{ _id: "a" }, { _id: "b" }];
    assert.equal(pickRemembered(items, "b", "a"), "b");
    assert.equal(pickRemembered(items, "deleted", "a"), "a");
    assert.equal(pickRemembered(items, null, "a"), "a");
    assert.equal(pickRemembered([], "b", undefined), null);
});

test("remembers scroll positions per game and item, 0 forgets", () => {
    const s = memoryStorage();
    assert.equal(getScrollPosition("g1", "rule:r1", s), 0);
    rememberScrollPosition("g1", "rule:r1", 420.4, s);
    rememberScrollPosition("g1", "scenario:p1", 80, s);
    rememberScrollPosition("g2", "rule:r1", 12, s);
    assert.equal(getScrollPosition("g1", "rule:r1", s), 420);
    assert.equal(getScrollPosition("g1", "scenario:p1", s), 80);
    assert.equal(getScrollPosition("g2", "rule:r1", s), 12);
    rememberScrollPosition("g1", "rule:r1", 0, s);
    assert.equal(getScrollPosition("g1", "rule:r1", s), 0);
});

test("scroll memory forgets the oldest positions past the limit", () => {
    const s = memoryStorage();
    for (let i = 0; i <= MAX_SCROLL_POSITIONS; i++) rememberScrollPosition("g1", `rule:${i}`, 10 + i, s);
    assert.equal(getScrollPosition("g1", "rule:0", s), 0);
    assert.equal(getScrollPosition("g1", "rule:1", s), 11);
    // Relire une position la rafraîchit : elle n'est plus la plus ancienne.
    rememberScrollPosition("g1", "rule:1", 11, s);
    rememberScrollPosition("g1", "rule:new", 5, s);
    assert.equal(getScrollPosition("g1", "rule:1", s), 11);
    assert.equal(getScrollPosition("g1", "rule:2", s), 0);
});

test("corrupted scroll memory is ignored", () => {
    const s = memoryStorage();
    s.setItem("wdyd:nav:g1:scroll", "{not json");
    assert.equal(getScrollPosition("g1", "rule:r1", s), 0);
    s.setItem("wdyd:nav:g1:scroll", "[1,2]");
    assert.equal(getScrollPosition("g1", "rule:r1", s), 0);
    assert.doesNotThrow(() => rememberScrollPosition("g1", "rule:r1", 30, s));
    assert.equal(getScrollPosition("g1", "rule:r1", s), 30);
});

test("remembers the scenario mode per game, edit by default", () => {
    const s = memoryStorage();
    assert.equal(getScenarioMode("g1", s), "edit");
    rememberScenarioMode("g1", "read", s);
    assert.equal(getScenarioMode("g1", s), "read");
    assert.equal(getScenarioMode("g2", s), "edit");
});
