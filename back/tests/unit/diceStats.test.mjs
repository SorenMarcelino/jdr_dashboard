import { test } from "node:test";
import assert from "node:assert/strict";
import { DICE_REGISTRY, rollDice } from "../../config/diceRegistry.mjs";
import {
    chiSquarePValue,
    chiSquareUniformity,
    expectedMean,
    expectedStdDev,
    faceCounts,
    mean,
    median,
    stdDev,
    summarizeRolls,
} from "../../utils/diceStats.mjs";

const close = (actual, expected, tolerance, label) =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} ≈ ${expected} (±${tolerance})`);

test("valeurs théoriques d'un dé équilibré", () => {
    assert.equal(expectedMean(6), 3.5);
    assert.equal(expectedMean(20), 10.5);
    close(expectedStdDev(6), 1.707825, 1e-6, "σ d6");
    close(expectedStdDev(20), 5.766281, 1e-6, "σ d20");
});

test("moyenne, médiane et écart-type d'une série connue", () => {
    const values = [2, 4, 4, 4, 5, 5, 7, 9];
    assert.equal(mean(values), 5);
    assert.equal(median(values), 4.5);
    assert.equal(median([3, 1, 2]), 2);
    close(stdDev(values), 2.138090, 1e-6, "σ échantillon");
    assert.equal(stdDev([42]), 0);
});

test("faceCounts compte chaque face, y compris les absentes", () => {
    assert.deepEqual(faceCounts([1, 1, 3, 4, 4, 4], 4), [2, 0, 1, 3]);
});

test("chiSquarePValue retrouve les valeurs critiques des tables", () => {
    // Valeurs critiques usuelles (p = 0,05 et p = 0,001) et cas limites.
    close(chiSquarePValue(3.841, 1), 0.05, 1e-4, "df=1 p=0,05");
    close(chiSquarePValue(11.070, 5), 0.05, 1e-4, "df=5 p=0,05");
    close(chiSquarePValue(30.144, 19), 0.05, 1e-4, "df=19 p=0,05");
    close(chiSquarePValue(20.515, 5), 0.001, 1e-5, "df=5 p=0,001");
    close(chiSquarePValue(123.225, 99), 0.05, 1e-4, "df=99 p=0,05");
    close(chiSquarePValue(2, 2), Math.exp(-1), 1e-12, "df=2 : p = e^(-x/2)");
    assert.equal(chiSquarePValue(0, 5), 1);
});

test("chiSquareUniformity : répartition parfaite contre dé pipé", () => {
    const fair = chiSquareUniformity([100, 100, 100, 100, 100, 100]);
    assert.equal(fair.chiSquare, 0);
    assert.equal(fair.df, 5);
    assert.equal(fair.pValue, 1);

    // Le 6 sort deux fois plus souvent : rejeté sans ambiguïté.
    const loaded = chiSquareUniformity([90, 90, 90, 90, 90, 180]);
    assert.ok(loaded.pValue < 1e-6, `p = ${loaded.pValue}`);
});

test("summarizeRolls résume une série", () => {
    const s = summarizeRolls([1, 2, 3, 4, 5, 6], 6);
    assert.equal(s.rolls, 6);
    assert.equal(s.mean, 3.5);
    assert.equal(s.median, 3.5);
    assert.equal(s.meanZScore, 0);
    assert.equal(s.min, 1);
    assert.equal(s.max, 6);
    assert.deepEqual(s.counts, [1, 1, 1, 1, 1, 1]);
    assert.equal(s.pValue, 1);
});

test("rollDice suit une loi uniforme pour chaque dé", () => {
    // Seuil très bas pour que le test ne soit jamais instable en CI (fausse
    // alerte ≈ 1 sur 10⁸ par dé) : il attrape un biais grossier (face
    // jamais tirée, décalage d'une face, mauvaise borne), pas un biais fin.
    // Pour une analyse détaillée : node back/scripts/dice-stats.mjs.
    for (const [type, { faces }] of Object.entries(DICE_REGISTRY)) {
        const results = Array.from({ length: faces * 200 }, () => rollDice(type, 1).results[0]);
        const s = summarizeRolls(results, faces);
        assert.ok(s.pValue > 1e-8, `${type}: khi² = ${s.chiSquare.toFixed(1)}, p = ${s.pValue}`);
        assert.equal(s.min, 1, `${type}: la face 1 sort`);
        assert.equal(s.max, faces, `${type}: la face ${faces} sort`);
    }
});
