// Mémoire de navigation entre les sections d'une partie (Scénarios, Règles,
// Lore) : dernier scénario ouvert, dernière page lue de chaque scénario,
// dernière entrée consultée de Règles et de Lore, position de défilement de
// chaque page ou entrée. Gardée par navigateur (localStorage), propre à
// chaque partie.
//
// Toutes les fonctions tolèrent un stockage absent ou qui refuse l'accès
// (rendu serveur, navigation privée, quota) : on retombe alors sur le
// comportement par défaut (liste des scénarios, première entrée…).

export type KnowledgeType = "rule" | "lore";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "wdyd:nav";

const keys = {
    lastScenario: (gameId: string) => `${PREFIX}:${gameId}:scenario`,
    scenarioPage: (gameId: string, scenarioId: string) => `${PREFIX}:${gameId}:scenario:${scenarioId}:page`,
    scenarioMode: (gameId: string) => `${PREFIX}:${gameId}:scenario-mode`,
    knowledgeEntry: (gameId: string, type: KnowledgeType) => `${PREFIX}:${gameId}:${type}`,
    scroll: (gameId: string) => `${PREFIX}:${gameId}:scroll`,
};

/** Positions de défilement gardées par partie (les plus anciennes sont oubliées). */
export const MAX_SCROLL_POSITIONS = 100;

function defaultStorage(): StorageLike | null {
    try {
        return typeof window === "undefined" ? null : window.localStorage;
    } catch {
        return null;
    }
}

function read(key: string, storage: StorageLike | null): string | null {
    try {
        return storage?.getItem(key) || null;
    } catch {
        return null;
    }
}

function write(key: string, value: string | null, storage: StorageLike | null) {
    try {
        if (value) storage?.setItem(key, value);
        else storage?.removeItem(key);
    } catch {
        // Stockage plein ou refusé : la mémoire de navigation est un confort.
    }
}

/** Dernier scénario ouvert dans la partie, ou null. */
export function getLastScenario(gameId: string, storage = defaultStorage()): string | null {
    return read(keys.lastScenario(gameId), storage);
}

export function rememberScenario(gameId: string, scenarioId: string, storage = defaultStorage()) {
    write(keys.lastScenario(gameId), scenarioId, storage);
}

/**
 * Oublie un scénario (supprimé ou introuvable) : il n'est plus le dernier
 * ouvert et sa dernière page lue est effacée.
 */
export function forgetScenario(gameId: string, scenarioId: string, storage = defaultStorage()) {
    if (getLastScenario(gameId, storage) === scenarioId) write(keys.lastScenario(gameId), null, storage);
    write(keys.scenarioPage(gameId, scenarioId), null, storage);
}

export function getScenarioPage(gameId: string, scenarioId: string, storage = defaultStorage()): string | null {
    return read(keys.scenarioPage(gameId, scenarioId), storage);
}

export function rememberScenarioPage(gameId: string, scenarioId: string, pageId: string, storage = defaultStorage()) {
    write(keys.scenarioPage(gameId, scenarioId), pageId, storage);
}

/** Mode du dernier scénario affiché : suivre un lien puis revenir ne quitte pas la lecture. */
export function getScenarioMode(gameId: string, storage = defaultStorage()): "edit" | "read" {
    return read(keys.scenarioMode(gameId), storage) === "read" ? "read" : "edit";
}

export function rememberScenarioMode(gameId: string, mode: "edit" | "read", storage = defaultStorage()) {
    write(keys.scenarioMode(gameId), mode, storage);
}

export function getKnowledgeEntry(gameId: string, type: KnowledgeType, storage = defaultStorage()): string | null {
    return read(keys.knowledgeEntry(gameId, type), storage);
}

export function rememberKnowledgeEntry(gameId: string, type: KnowledgeType, entryId: string, storage = defaultStorage()) {
    write(keys.knowledgeEntry(gameId, type), entryId, storage);
}

function readScrollMap(gameId: string, storage: StorageLike | null): Record<string, number> {
    const raw = read(keys.scroll(gameId), storage);
    if (!raw) return {};
    try {
        const parsed: unknown = JSON.parse(raw);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, number>) : {};
    } catch {
        return {};
    }
}

/**
 * Position de défilement retenue pour un élément (`scenario:<pageId>`,
 * `rule:<entryId>`…), ou 0.
 */
export function getScrollPosition(gameId: string, itemKey: string, storage = defaultStorage()): number {
    const value = readScrollMap(gameId, storage)[itemKey];
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

export function rememberScrollPosition(gameId: string, itemKey: string, top: number, storage = defaultStorage()) {
    const map = readScrollMap(gameId, storage);
    // Retirée puis remise : l'ordre d'insertion sert d'ordre d'ancienneté.
    delete map[itemKey];
    const rounded = Math.round(top);
    if (Number.isFinite(rounded) && rounded > 0) map[itemKey] = rounded;
    const ids = Object.keys(map);
    for (const id of ids.slice(0, Math.max(0, ids.length - MAX_SCROLL_POSITIONS))) delete map[id];
    write(keys.scroll(gameId), Object.keys(map).length > 0 ? JSON.stringify(map) : null, storage);
}

/**
 * Élément à rouvrir : celui mémorisé s'il existe encore dans la liste, sinon
 * le repli (page d'entrée, première entrée…).
 */
export function pickRemembered<T extends { _id: string }>(
    items: T[],
    remembered: string | null,
    fallback: string | null | undefined
): string | null {
    if (remembered && items.some((item) => item._id === remembered)) return remembered;
    return fallback ?? null;
}
