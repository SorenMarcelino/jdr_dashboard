import { DICE_REGISTRY } from "../config/diceRegistry.mjs";

/**
 * Valide un lancer de dés réels saisi à la main. Le total est toujours
 * recalculé ici. Retourne le lancer à enregistrer, ou null s'il est invalide.
 */
export function validateRealRoll(diceType, results) {
    if (typeof diceType !== "string" || !Object.hasOwn(DICE_REGISTRY, diceType)) return null;
    const { faces, maxQuantity } = DICE_REGISTRY[diceType];

    if (!Array.isArray(results) || results.length < 1 || results.length > maxQuantity) return null;
    // Copie : un tableau à trous devient une suite d'undefined, donc refusée.
    const values = [...results];
    if (!values.every((r) => Number.isInteger(r) && r >= 1 && r <= faces)) return null;

    return {
        diceType,
        quantity: values.length,
        results: values,
        total: values.reduce((a, b) => a + b, 0),
    };
}
