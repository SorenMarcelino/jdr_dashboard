import type { DiceType } from "@/config/diceConfig";

/**
 * Lit la valeur saisie pour un dé réel : entier de 1 au nombre de faces, ou
 * null. Au d100, « 00 » (ou « 0 ») se lit 100, comme sur les dés.
 */
export function parseDieValue(raw: string, diceType: DiceType, faces: number): number | null {
    const text = raw.trim();
    if (!/^\d+$/.test(text)) return null;
    const value = Number(text);
    if (value === 0 && diceType === "d100") return 100;
    return value >= 1 && value <= faces ? value : null;
}
