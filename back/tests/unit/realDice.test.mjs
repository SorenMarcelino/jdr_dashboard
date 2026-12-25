import { test } from "node:test";
import assert from "node:assert/strict";
import { validateRealRoll } from "../../utils/realDice.mjs";

test("validateRealRoll accepte un lancer valide et calcule le total", () => {
    assert.deepEqual(validateRealRoll("d20", [14, 7]), {
        diceType: "d20", quantity: 2, results: [14, 7], total: 21,
    });
    assert.equal(validateRealRoll("d100", [100]).total, 100);
    assert.equal(validateRealRoll("d6", Array(10).fill(6)).total, 60);
});

test("validateRealRoll refuse les valeurs hors bornes ou non entières", () => {
    for (const results of [[0], [21], [-1], [1.5], ["7"], [null], [NaN], [14, 21]]) {
        assert.equal(validateRealRoll("d20", results), null, JSON.stringify(results));
    }
});

test("validateRealRoll refuse un nombre de dés invalide", () => {
    assert.equal(validateRealRoll("d20", []), null);
    assert.equal(validateRealRoll("d20", "14"), null);
    assert.equal(validateRealRoll("d20", undefined), null);
    assert.equal(validateRealRoll("d20", Array(3)), null);
    assert.equal(validateRealRoll("d6", Array(11).fill(1)), null);
    assert.equal(validateRealRoll("d100", [10, 20]), null);
});

test("validateRealRoll refuse un dé inconnu, y compris un nom hérité d'Object", () => {
    for (const type of ["d3", "constructor", undefined, null, {}]) {
        assert.equal(validateRealRoll(type, [1]), null);
    }
});
