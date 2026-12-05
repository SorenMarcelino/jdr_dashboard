// Lance les tests unitaires (sans base) avec `node --test`.
//
// Remplace les motifs passés à `node --test` ("back/tests/unit/*.test.mjs",
// "src/**/*.test.mjs") : node ne les développe lui-même qu'à partir de
// Node 21, et le shell de npm (sh) ne connaît pas `**`. On liste donc les
// fichiers ici.
//
// Les tests du frontend importent directement des fichiers .ts : il faut que
// Node sache retirer les types (natif depuis Node 23.6, derrière
// --experimental-strip-types depuis 22.6). Sur un Node plus ancien, ils sont
// ignorés avec un avertissement ; la CI (Node 24) les exécute.

import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

const findTests = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === "node_modules" ? [] : findTests(path);
        return entry.name.endsWith(".test.mjs") ? [path] : [];
    });

const [major, minor] = process.versions.node.split(".").map(Number);
const nativeStrip = Boolean(process.features?.typescript);
const flagStrip = !nativeStrip && (major > 22 || (major === 22 && minor >= 6));

const files = findTests(join(root, "back", "tests", "unit"));
const args = ["--test"];
const frontendTests = findTests(join(root, "src"));

if (nativeStrip || flagStrip) {
    if (flagStrip) args.push("--experimental-strip-types");
    files.push(...frontendTests);
} else if (frontendTests.length > 0) {
    console.warn(
        `⚠️  Node ${process.versions.node} ne sait pas exécuter le TypeScript : ` +
        `${frontendTests.length} fichier(s) de tests frontend ignoré(s) ` +
        `(${frontendTests.map((f) => relative(root, f)).join(", ")}). ` +
        `Il faut Node ≥ 22.6 ; la CI les exécute en Node 24.\n`
    );
}

const result = spawnSync(process.execPath, [...args, ...files], { stdio: "inherit", cwd: root });
process.exit(result.status ?? 1);
