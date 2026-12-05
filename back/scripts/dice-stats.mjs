// Test d'aléatoire des dés : lance N fois chaque dé du registre avec la
// fonction utilisée en partie (rollDice, appelée par le socket) et compare
// moyenne, écart-type et médiane observés aux valeurs théoriques d'un dé
// équilibré, puis applique un test du khi-deux d'uniformité par dé.
//
//   node back/scripts/dice-stats.mjs                    1000 lancers par dé
//   node back/scripts/dice-stats.mjs --rolls 100000     plus de lancers
//   node back/scripts/dice-stats.mjs --dice d6,d20      seulement certains dés
//   node back/scripts/dice-stats.mjs --faces            détail des apparitions par face
//
// Aucune base nécessaire. Code de sortie 1 si un dé a une p-valeur < 0,001
// (à 7 dés, un faux positif arrive environ une fois sur 140 : relancer avec
// plus de lancers avant de conclure).

import { parseArgs } from "node:util";
import { DICE_REGISTRY, rollDice } from "../config/diceRegistry.mjs";
import { summarizeRolls } from "../utils/diceStats.mjs";

const SUSPECT_P = 0.01;
const FAIL_P = 0.001;

const USAGE = `Usage : dice-stats.mjs [--rolls N] [--dice d6,d20] [--faces]`;

function parseOptions() {
    const { values } = parseArgs({
        options: {
            rolls: { type: "string", default: "1000" },
            dice: { type: "string" },
            faces: { type: "boolean", default: false },
            help: { type: "boolean", short: "h", default: false },
        },
    });
    if (values.help) {
        console.log(USAGE);
        process.exit(0);
    }

    const rolls = Number(values.rolls);
    if (!Number.isInteger(rolls) || rolls < 2) {
        throw new Error(`--rolls attend un entier ≥ 2 (reçu : ${values.rolls})`);
    }

    const types = values.dice ? values.dice.split(",").map((t) => t.trim()) : Object.keys(DICE_REGISTRY);
    const unknown = types.filter((t) => !DICE_REGISTRY[t]);
    if (unknown.length) {
        throw new Error(`Dé inconnu : ${unknown.join(", ")} (disponibles : ${Object.keys(DICE_REGISTRY).join(", ")})`);
    }
    return { rolls, types, showFaces: values.faces };
}

const fmt = (n, digits = 2) => n.toFixed(digits);
const fmtP = (p) => (p < 0.0001 ? p.toExponential(1) : p.toFixed(4));

function verdict(pValue) {
    if (pValue < FAIL_P) return "❌ anormal";
    if (pValue < SUSPECT_P) return "⚠️  à surveiller";
    return "✅ OK";
}

function main() {
    const { rolls, types, showFaces } = parseOptions();
    console.log(`Lancers de ${rolls.toLocaleString("fr-FR")} dés de chaque type (rollDice, crypto.randomInt)\n`);

    const rows = {};
    const summaries = {};
    for (const type of types) {
        const { faces } = DICE_REGISTRY[type];
        const results = Array.from({ length: rolls }, () => rollDice(type, 1).results[0]);
        const s = summarizeRolls(results, faces);
        summaries[type] = s;
        rows[DICE_REGISTRY[type].label] = {
            "moyenne": `${fmt(s.mean)} (${fmt(s.expectedMean)})`,
            "écart (σ/√n)": fmt(s.meanZScore),
            "écart-type": `${fmt(s.stdDev)} (${fmt(s.expectedStdDev)})`,
            "médiane": `${s.median} (${s.expectedMedian})`,
            "min–max": `${s.min}–${s.max}`,
            "khi²": `${fmt(s.chiSquare, 1)} / ${s.df} ddl`,
            "p-valeur": fmtP(s.pValue),
            "verdict": verdict(s.pValue),
        };
    }

    console.table(rows);
    console.log(
        "Entre parenthèses : valeur théorique d'un dé équilibré.\n" +
        "écart (σ/√n) : distance de la moyenne observée à la théorique, en erreurs standard (suspect au-delà de ±3).\n" +
        `p-valeur (khi² d'uniformité) : probabilité qu'un dé équilibré s'écarte autant ; ` +
        `< ${SUSPECT_P} à surveiller, < ${FAIL_P} anormal.`
    );

    const unreliable = types.filter((t) => summaries[t].expectedPerFace < 5);
    if (unreliable.length) {
        console.warn(
            `\n⚠️  Khi² peu fiable pour ${unreliable.join(", ")} : moins de 5 apparitions attendues par face. ` +
            `Augmenter --rolls.`
        );
    }

    if (showFaces) {
        for (const type of types) {
            const { counts, expectedPerFace } = summaries[type];
            console.log(`\n${DICE_REGISTRY[type].label} — apparitions par face (attendu : ${fmt(expectedPerFace, 1)})`);
            console.log(counts.map((c, i) => `${i + 1}: ${c}`).join("  "));
        }
    }

    const failed = types.filter((t) => summaries[t].pValue < FAIL_P);
    if (failed.length) {
        console.error(`\n❌ Répartition anormale pour ${failed.join(", ")} (p < ${FAIL_P}).`);
        process.exitCode = 1;
    }
}

try {
    main();
} catch (err) {
    console.error(err.message);
    console.error(USAGE);
    process.exitCode = 1;
}
