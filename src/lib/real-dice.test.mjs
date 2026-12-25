import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDieValue } from "./real-dice.ts";

test("parseDieValue lit un entier dans les bornes du dé", () => {
    assert.equal(parseDieValue(" 14 ", "d20", 20), 14);
    assert.equal(parseDieValue("1", "d4", 4), 1);
    assert.equal(parseDieValue("07", "d100", 100), 7);
});

test("parseDieValue : 00 et 0 valent 100 au d100 seulement", () => {
    assert.equal(parseDieValue("00", "d100", 100), 100);
    assert.equal(parseDieValue("0", "d100", 100), 100);
    assert.equal(parseDieValue("100", "d100", 100), 100);
    assert.equal(parseDieValue("0", "d20", 20), null);
    assert.equal(parseDieValue("0", "d10", 10), null);
});

test("parseDieValue refuse toute autre saisie", () => {
    for (const raw of ["", " ", "21", "1.5", "1e1", "-3", "abc"]) {
        assert.equal(parseDieValue(raw, "d20", 20), null, raw);
    }
    assert.equal(parseDieValue("101", "d100", 100), null);
});
