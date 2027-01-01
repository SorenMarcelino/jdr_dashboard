import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaveQueue } from "./save-queue.ts";

// Serveur simulé : chaque envoi reste en attente jusqu'à resolve() / reject().
function setup() {
    const calls = [];
    const statuses = [];
    const queue = createSaveQueue(
        (patch) => new Promise((resolve, reject) => calls.push({ patch, resolve, reject })),
        (status) => statuses.push(status)
    );
    return { queue, calls, statuses };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("envoie aussitôt les champs modifiés", async () => {
    const { queue, calls, statuses } = setup();
    queue.push({ hp: 5 });
    assert.deepEqual(calls.map((c) => c.patch), [{ hp: 5 }]);
    calls[0].resolve();
    await tick();
    assert.deepEqual(statuses, ["saving", "saved"]);
});

test("un seul envoi à la fois : la suite est regroupée dans le suivant", async () => {
    const { queue, calls, statuses } = setup();
    queue.push({ hp: 5 });
    queue.push({ hp: 6 });
    queue.push({ name: "Noor" });
    assert.equal(calls.length, 1);
    calls[0].resolve();
    await tick();
    assert.deepEqual(calls[1].patch, { hp: 6, name: "Noor" });
    assert.deepEqual(statuses, ["saving"]);
    calls[1].resolve();
    await tick();
    assert.deepEqual(statuses, ["saving", "saved"]);
});

test("un échec garde les champs, flush() les renvoie", async (t) => {
    t.mock.method(console, "error", () => {});
    const { queue, calls, statuses } = setup();
    queue.push({ hp: 5, name: "Noor" });
    queue.push({ hp: 6 });
    calls[0].reject(new Error("réseau"));
    await tick();
    assert.equal(statuses.at(-1), "error");
    assert.equal(calls.length, 1);
    queue.flush();
    assert.deepEqual(calls[1].patch, { hp: 6, name: "Noor" });
    calls[1].resolve();
    await tick();
    assert.equal(statuses.at(-1), "saved");
});

test("flush() sans modification n'envoie rien", () => {
    const { queue, calls, statuses } = setup();
    queue.flush();
    assert.equal(calls.length, 0);
    assert.deepEqual(statuses, []);
});
