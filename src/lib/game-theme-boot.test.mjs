import { test } from "node:test";
import assert from "node:assert/strict";
// Node exécute directement le TypeScript (type stripping).
import {
    buildGameThemeBootScript,
    getRememberedGameTheme,
    isGameId,
    rememberGameTheme,
} from "./game-theme-boot.ts";

const GAME_ID = "65f0c0ffee0123456789abcd";
const SCHEMES = { magnus_archives: "dark", hydre: "dark", plain: null };

function memoryStorage() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        removeItem: (k) => map.delete(k),
    };
}

// Exécute le script dans un faux navigateur et renvoie l'état de <html>.
function runScript(script, stored) {
    const attrs = new Map();
    const classes = new Set(["light"]);
    const root = {
        setAttribute: (k, v) => attrs.set(k, v),
        classList: {
            add: (...c) => c.forEach((x) => classes.add(x)),
            remove: (...c) => c.forEach((x) => classes.delete(x)),
        },
        style: {},
    };
    const localStorage = { getItem: (k) => stored[k] ?? null };
    new Function("localStorage", "document", script)(localStorage, { documentElement: root });
    return { theme: attrs.get("data-game-theme"), classes: [...classes].sort(), colorScheme: root.style.colorScheme };
}

test("isGameId accepts only Mongo ids", () => {
    assert.equal(isGameId(GAME_ID), true);
    for (const bad of ["", "abc", `${GAME_ID}0`, "zzzzzzzzzzzzzzzzzzzzzzzz", "</script><script>alert(1)//"]) {
        assert.equal(isGameId(bad), false, bad);
    }
});

test("remembers the theme per game, null forgets it", () => {
    const s = memoryStorage();
    rememberGameTheme(GAME_ID, "hydre", s);
    assert.equal(getRememberedGameTheme(GAME_ID, s), "hydre");
    rememberGameTheme(GAME_ID, null, s);
    assert.equal(getRememberedGameTheme(GAME_ID, s), null);
});

test("a throwing storage falls back silently", () => {
    const throwing = {
        getItem: () => { throw new Error("denied"); },
        setItem: () => { throw new Error("quota"); },
        removeItem: () => { throw new Error("denied"); },
    };
    assert.doesNotThrow(() => rememberGameTheme(GAME_ID, "hydre", throwing));
    assert.equal(getRememberedGameTheme(GAME_ID, throwing), null);
});

test("boot script is refused for anything but a game id", () => {
    assert.equal(buildGameThemeBootScript("</script><script>alert(1)//", SCHEMES), null);
    assert.equal(buildGameThemeBootScript("../etc", SCHEMES), null);
});

test("boot script never contains a closing script tag", () => {
    const script = buildGameThemeBootScript(GAME_ID, { "</script>": "dark" });
    assert.ok(script);
    assert.equal(script.includes("</"), false);
});

test("boot script applies a remembered theme and its forced scheme", () => {
    const script = buildGameThemeBootScript(GAME_ID, SCHEMES);
    const state = runScript(script, { [`wdyd:theme:${GAME_ID}`]: "hydre" });
    assert.deepEqual(state, { theme: "hydre", classes: ["dark"], colorScheme: "dark" });
});

test("boot script applies a theme without forced scheme as is", () => {
    const script = buildGameThemeBootScript(GAME_ID, SCHEMES);
    const state = runScript(script, { [`wdyd:theme:${GAME_ID}`]: "plain" });
    assert.deepEqual(state, { theme: "plain", classes: ["light"], colorScheme: undefined });
});

test("boot script ignores unknown or missing themes", () => {
    const script = buildGameThemeBootScript(GAME_ID, SCHEMES);
    for (const stored of [{}, { [`wdyd:theme:${GAME_ID}`]: "unknown" }, { [`wdyd:theme:${GAME_ID}`]: "toString" }]) {
        assert.deepEqual(runScript(script, stored), { theme: undefined, classes: ["light"], colorScheme: undefined });
    }
});
