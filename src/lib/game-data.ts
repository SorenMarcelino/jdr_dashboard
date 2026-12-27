"use client";

// Données d'une partie, chargées via SWR : chaque ressource a une clé (son
// URL) et un cache partagé par toute l'app. Revenir sur une page déjà vue
// affiche le cache tout de suite, puis le rafraîchit en arrière-plan (au
// montage). Les composants qui modifient une ressource mettent le cache à
// jour avec `mutate(…, { revalidate: false })` : la prochaine visite affiche
// l'état enregistré, pas celui du premier chargement.
//
// Chaque clé a toujours le même fetcher (celui de son hook) : deux
// composants qui lisent la même ressource partagent la même requête.

import useSWR from "swr";
import axios from "axios";
import { API_URL } from "@/lib/api";
import type { LinkTargetsIndex } from "@/lib/internal-links";

export type GameMember = {
    _id: string;
    username: string;
};

export type GameData = {
    _id: string;
    name: string;
    characterSheet: string;
    createdBy: GameMember;
    players: GameMember[];
    inviteCode: string;
};

export type ScenarioSummary = {
    _id: string;
    title: string;
    description: string;
    order: number;
    createdAt: string;
    updatedAt: string;
    pageCount: number;
};

export type ScenarioData = {
    _id: string;
    title: string;
    description: string;
    entryPageId: string | null;
    currentPageId: string | null;
    gameId: string;
    /** Ordre enregistré des thèmes ; peut être incomplet (cf. orderThemes). */
    themeOrder: string[];
};

export type PageSummary = {
    _id: string;
    title: string;
    order: number;
    tags: string[];
};

export type ScenarioDetail = {
    scenario: ScenarioData;
    pages: PageSummary[];
};

/** Contenu TipTap (JSON) tel que l'API le renvoie : un `doc`, ou rien. */
export type RichContent = { type?: string; [key: string]: unknown } | null;

export type ScenarioPageDoc = {
    _id: string;
    title: string;
    content: RichContent;
    tags: string[];
};

export type KnowledgeType = "rule" | "lore";

export type KnowledgeEntrySummary = {
    _id: string;
    title: string;
    category: string;
    visibleToPlayers: boolean;
    order: number;
};

export type KnowledgeEntryDoc = {
    _id: string;
    type: KnowledgeType;
    title: string;
    category: string;
    visibleToPlayers: boolean;
    content: RichContent;
};

export const gameKeys = {
    game: (gameId: string) => `${API_URL}/games/${gameId}`,
    profile: () => `${API_URL}/api/profile`,
    scenarios: (gameId: string) => `${API_URL}/games/${gameId}/scenarios`,
    scenario: (gameId: string, scenarioId: string) => `${API_URL}/games/${gameId}/scenarios/${scenarioId}`,
    scenarioPage: (gameId: string, scenarioId: string, pageId: string) =>
        `${API_URL}/games/${gameId}/scenarios/${scenarioId}/pages/${pageId}`,
    knowledgeList: (gameId: string, type: KnowledgeType) =>
        `${API_URL}/games/${gameId}/knowledge-entries?type=${type}`,
    knowledgeEntry: (gameId: string, entryId: string) => `${API_URL}/games/${gameId}/knowledge-entries/${entryId}`,
    linkTargets: (gameId: string) => `${API_URL}/games/${gameId}/link-targets`,
};

/** Fetcher par défaut (SWRConfig) : corps de la réponse. */
export const swrFetcher = (url: string) => axios.get(url).then((res) => res.data);

// L'API répond { success: false } sur certains refus : on le traite comme une
// erreur, pour qu'aucun composant n'affiche une ressource vide comme valide.
async function getData<T>(url: string, pick: (data: Record<string, unknown>) => T): Promise<T> {
    const res = await axios.get(url);
    if (!res.data?.success) throw new Error(`Réponse refusée : ${url}`);
    return pick(res.data);
}

/** Statut HTTP d'une erreur de chargement (undefined : réseau, réponse refusée…). */
export function errorStatus(error: unknown): number | undefined {
    return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function useGame(gameId: string) {
    return useSWR<GameData>(gameKeys.game(gameId), (url: string) => getData(url, (d) => d.game as GameData));
}

export function useProfile() {
    return useSWR<GameMember>(gameKeys.profile(), (url: string) => getData(url, (d) => d.user as GameMember));
}

export function useScenarios(gameId: string) {
    return useSWR<ScenarioSummary[]>(gameKeys.scenarios(gameId), (url: string) =>
        getData(url, (d) => (d.scenarios as ScenarioSummary[]) ?? [])
    );
}

/** Scénario et sommaire de ses pages. `scenarioId` null : rien à charger. */
export function useScenarioDetail(gameId: string, scenarioId: string | null) {
    return useSWR<ScenarioDetail>(scenarioId ? gameKeys.scenario(gameId, scenarioId) : null, (url: string) =>
        getData(url, (d) => {
            const s = d.scenario as ScenarioData & { themeOrder?: string[] };
            const pages = (d.pages as (PageSummary & { tags?: string[] })[]) ?? [];
            return {
                scenario: {
                    _id: s._id,
                    title: s.title,
                    description: s.description,
                    entryPageId: s.entryPageId,
                    currentPageId: s.currentPageId,
                    gameId,
                    themeOrder: s.themeOrder ?? [],
                },
                pages: pages.map((p) => ({ _id: p._id, title: p.title, order: p.order, tags: p.tags || [] })),
            };
        })
    );
}

export function useScenarioPage(gameId: string, scenarioId: string, pageId: string | null) {
    return useSWR<ScenarioPageDoc>(pageId ? gameKeys.scenarioPage(gameId, scenarioId, pageId) : null, (url: string) =>
        getData(url, (d) => {
            const p = d.page as ScenarioPageDoc & { tags?: string[] };
            return { _id: p._id, title: p.title, content: p.content ?? null, tags: p.tags || [] };
        })
    );
}

/** Entrées de Règles ou de Lore (filtrées par le serveur selon le rôle). */
export function useKnowledgeList(gameId: string, type: KnowledgeType) {
    return useSWR<KnowledgeEntrySummary[]>(gameKeys.knowledgeList(gameId, type), (url: string) =>
        getData(url, (d) =>
            ((d.entries as Partial<KnowledgeEntrySummary>[]) ?? []).map((e) => ({
                _id: e._id as string,
                title: e.title ?? "",
                category: e.category || "",
                visibleToPlayers: e.visibleToPlayers ?? true,
                order: e.order ?? 0,
            }))
        )
    );
}

export function useKnowledgeEntry(gameId: string, entryId: string | null) {
    return useSWR<KnowledgeEntryDoc>(entryId ? gameKeys.knowledgeEntry(gameId, entryId) : null, (url: string) =>
        getData(url, (d) => {
            const e = d.entry as Partial<KnowledgeEntryDoc>;
            return {
                _id: (e._id as string) ?? entryId ?? "",
                type: (e.type === "lore" ? "lore" : "rule") as KnowledgeType,
                title: e.title ?? "",
                category: e.category || "",
                visibleToPlayers: e.visibleToPlayers ?? true,
                content: e.content ?? null,
            };
        })
    );
}

/** Pages, entrées et titres que l'on peut viser avec « Lier » (MJ ; null : pas de chargement). */
export function useLinkTargets(gameId: string | null) {
    return useSWR<LinkTargetsIndex>(gameId ? gameKeys.linkTargets(gameId) : null, (url: string) =>
        getData(url, (d) => ({
            scenarios: (d.scenarios as LinkTargetsIndex["scenarios"]) ?? [],
            lore: (d.lore as LinkTargetsIndex["lore"]) ?? [],
            rule: (d.rule as LinkTargetsIndex["rule"]) ?? [],
        }))
    );
}
