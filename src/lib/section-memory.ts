// Mémoire de navigation entre les sections d'une partie (Scénarios, Règles,
// Lore) : dernier scénario ouvert, dernière page lue de chaque scénario,
// dernière entrée consultée de Règles et de Lore. Gardée par navigateur
// (localStorage), propre à chaque partie.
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
    knowledgeEntry: (gameId: string, type: KnowledgeType) => `${PREFIX}:${gameId}:${type}`,
};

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

export function getKnowledgeEntry(gameId: string, type: KnowledgeType, storage = defaultStorage()): string | null {
    return read(keys.knowledgeEntry(gameId, type), storage);
}

export function rememberKnowledgeEntry(gameId: string, type: KnowledgeType, entryId: string, storage = defaultStorage()) {
    write(keys.knowledgeEntry(gameId, type), entryId, storage);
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
