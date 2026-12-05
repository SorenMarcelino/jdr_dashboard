// Statistiques d'une série de lancers d'un dé à `faces` faces équilibré
// (loi uniforme discrète sur 1..faces) : moyenne, écart-type, médiane, et test
// du khi-deux d'uniformité. Utilisé par back/scripts/dice-stats.mjs.

/** Moyenne théorique d'un dé équilibré : (n + 1) / 2. */
export const expectedMean = (faces) => (faces + 1) / 2;

/** Écart-type théorique d'un dé équilibré : √((n² − 1) / 12). */
export const expectedStdDev = (faces) => Math.sqrt((faces * faces - 1) / 12);

export function mean(values) {
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** Écart-type de l'échantillon (correction de Bessel, n − 1). */
export function stdDev(values) {
    if (values.length < 2) return 0;
    const m = mean(values);
    const squares = values.reduce((sum, v) => sum + (v - m) ** 2, 0);
    return Math.sqrt(squares / (values.length - 1));
}

export function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Nombre d'apparitions de chaque face : counts[f - 1] pour la face f. */
export function faceCounts(values, faces) {
    const counts = new Array(faces).fill(0);
    for (const v of values) counts[v - 1]++;
    return counts;
}

// ln Γ(x), approximation de Lanczos (g = 7, 9 coefficients), précise à ~1e-15.
const LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

function lnGamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
    x -= 1;
    let a = LANCZOS[0];
    const t = x + 7.5;
    for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/**
 * Fonction gamma incomplète supérieure régularisée Q(a, x) : série pour
 * x < a + 1, fraction continue de Lentz sinon (Numerical Recipes, gammq).
 */
function upperRegularizedGamma(a, x) {
    if (x <= 0) return 1;
    const EPS = 1e-15;
    const MAX_ITER = 1000;
    const logPrefix = -x + a * Math.log(x) - lnGamma(a);

    if (x < a + 1) {
        let term = 1 / a;
        let sum = term;
        for (let n = 1; n < MAX_ITER; n++) {
            term *= x / (a + n);
            sum += term;
            if (Math.abs(term) < Math.abs(sum) * EPS) break;
        }
        return 1 - sum * Math.exp(logPrefix);
    }

    const TINY = 1e-300;
    let b = x + 1 - a;
    let c = 1 / TINY;
    let d = 1 / b;
    let h = d;
    for (let i = 1; i < MAX_ITER; i++) {
        const an = -i * (i - a);
        b += 2;
        d = an * d + b;
        if (Math.abs(d) < TINY) d = TINY;
        c = b + an / c;
        if (Math.abs(c) < TINY) c = TINY;
        d = 1 / d;
        const delta = d * c;
        h *= delta;
        if (Math.abs(delta - 1) < EPS) break;
    }
    return Math.exp(logPrefix) * h;
}

/** p-valeur d'une statistique du khi-deux à `df` degrés de liberté. */
export function chiSquarePValue(chiSquare, df) {
    return upperRegularizedGamma(df / 2, chiSquare / 2);
}

/**
 * Test du khi-deux d'uniformité : compare les apparitions de chaque face à
 * l'effectif attendu (n / faces). Une p-valeur très faible (< 0,001) signale
 * une répartition improbable pour un dé équilibré. Le test n'est fiable que
 * si chaque face est attendue au moins 5 fois.
 */
export function chiSquareUniformity(counts) {
    const total = counts.reduce((sum, c) => sum + c, 0);
    const expected = total / counts.length;
    const chiSquare = counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
    const df = counts.length - 1;
    return { chiSquare, df, pValue: chiSquarePValue(chiSquare, df), expectedPerFace: expected };
}

/** Résumé complet d'une série de lancers d'un dé à `faces` faces. */
export function summarizeRolls(values, faces) {
    const counts = faceCounts(values, faces);
    const m = mean(values);
    const theoreticalMean = expectedMean(faces);
    const theoreticalStdDev = expectedStdDev(faces);
    return {
        rolls: values.length,
        mean: m,
        expectedMean: theoreticalMean,
        // Écart de la moyenne observée à la moyenne théorique, en erreurs
        // standard (σ / √n) : au-delà de ±3, c'est suspect.
        meanZScore: (m - theoreticalMean) / (theoreticalStdDev / Math.sqrt(values.length)),
        stdDev: stdDev(values),
        expectedStdDev: theoreticalStdDev,
        median: median(values),
        expectedMedian: theoreticalMean,
        // Pas de Math.min(...values) : déborde la pile au-delà de ~10⁵ lancers.
        min: counts.findIndex((c) => c > 0) + 1,
        max: faces - [...counts].reverse().findIndex((c) => c > 0),
        counts,
        ...chiSquareUniformity(counts),
    };
}
