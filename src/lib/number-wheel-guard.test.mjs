import { test } from "node:test";
import assert from "node:assert/strict";
import { guardNumberInputsFromWheel } from "./number-wheel-guard.ts";

// Document minimal : un seul champ actif, qui perd le focus sur blur().
function setup({ tagName = "INPUT", type = "number" } = {}) {
    const doc = new EventTarget();
    const field = { tagName, type, blurred: false, blur() { this.blurred = true; } };
    doc.activeElement = field;
    const stop = guardNumberInputsFromWheel(doc);
    const wheel = (target = field) => {
        const event = new Event("wheel");
        Object.defineProperty(event, "target", { value: target });
        doc.dispatchEvent(event);
    };
    return { field, wheel, stop };
}

test("la molette sur un champ numérique actif lui retire le focus", () => {
    const { field, wheel } = setup();
    wheel();
    assert.equal(field.blurred, true);
});

test("la molette ailleurs laisse le focus au champ numérique", () => {
    const { field, wheel } = setup();
    wheel({ tagName: "DIV" });
    assert.equal(field.blurred, false);
});

test("la molette ne touche pas aux autres champs", () => {
    for (const options of [{ type: "text" }, { tagName: "TEXTAREA", type: "textarea" }]) {
        const { field, wheel } = setup(options);
        wheel();
        assert.equal(field.blurred, false);
    }
});

test("la fonction renvoyée retire l'écouteur", () => {
    const { field, wheel, stop } = setup();
    stop();
    wheel();
    assert.equal(field.blurred, false);
});
