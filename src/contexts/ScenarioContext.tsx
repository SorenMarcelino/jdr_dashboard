"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { getScenarioMode, rememberScenarioMode } from "@/lib/section-memory";
import { useScenarioDetail, type PageSummary, type ScenarioData } from "@/lib/game-data";

export type { PageSummary, ScenarioData } from "@/lib/game-data";

type ScenarioContextType = {
    scenario: ScenarioData | null;
    /** true tant que le scénario n'a jamais été chargé (rien en cache, pas d'erreur). */
    loading: boolean;
    /** Erreur de chargement (scénario supprimé, accès refusé…). */
    error: unknown;
    pages: PageSummary[];
    /** Remplace le sommaire et, s'il est donné, l'ordre des thèmes. */
    setPages: (p: PageSummary[], themeOrder?: string[]) => void;
    currentPageId: string | null;
    navigateToPage: (pageId: string) => void;
    mode: "edit" | "read";
    setMode: (m: "edit" | "read") => void;
    addPage: (page: PageSummary) => void;
    removePage: (pageId: string) => void;
    updatePageTitle: (pageId: string, title: string) => void;
};

const ScenarioContext = createContext<ScenarioContextType | null>(null);

const NO_PAGES: PageSummary[] = [];
const LOCAL = { revalidate: false } as const;

/**
 * Scénario ouvert et sommaire de ses pages. Ils vivent dans le cache SWR
 * (src/lib/game-data.ts, même clé que le fil d'Ariane de la coquille) :
 * chaque modification du sommaire le met à jour, et revenir sur le scénario
 * l'affiche tout de suite.
 */
export function ScenarioProvider({
    gameId,
    scenarioId,
    children,
}: {
    gameId: string;
    scenarioId: string;
    children: ReactNode;
}) {
    const { data, error, mutate } = useScenarioDetail(gameId, scenarioId);
    const [currentPageId, setCurrentPageId] = useState<string | null>(null);
    const [mode, setModeState] = useState<"edit" | "read">(() => getScenarioMode(gameId));

    const setMode = useCallback(
        (m: "edit" | "read") => {
            setModeState(m);
            rememberScenarioMode(gameId, m);
        },
        [gameId]
    );

    const navigateToPage = useCallback((pageId: string) => {
        setCurrentPageId(pageId);
    }, []);

    const updatePages = useCallback(
        (update: (pages: PageSummary[]) => PageSummary[]) =>
            void mutate((prev) => (prev ? { ...prev, pages: update(prev.pages) } : prev), LOCAL),
        [mutate]
    );

    const setPages = useCallback(
        (pages: PageSummary[], themeOrder?: string[]) =>
            void mutate(
                (prev) =>
                    prev && {
                        ...prev,
                        pages,
                        scenario: themeOrder ? { ...prev.scenario, themeOrder } : prev.scenario,
                    },
                LOCAL
            ),
        [mutate]
    );

    const addPage = useCallback((page: PageSummary) => updatePages((prev) => [...prev, page]), [updatePages]);

    const removePage = useCallback(
        (pageId: string) => {
            updatePages((prev) => prev.filter((p) => p._id !== pageId));
            setCurrentPageId((prev) => (prev === pageId ? null : prev));
        },
        [updatePages]
    );

    const updatePageTitle = useCallback(
        (pageId: string, title: string) =>
            updatePages((prev) => prev.map((p) => (p._id === pageId ? { ...p, title } : p))),
        [updatePages]
    );

    return (
        <ScenarioContext.Provider
            value={{
                scenario: data?.scenario ?? null,
                loading: data === undefined && !error,
                error,
                pages: data?.pages ?? NO_PAGES,
                setPages,
                currentPageId,
                navigateToPage,
                mode,
                setMode,
                addPage,
                removePage,
                updatePageTitle,
            }}
        >
            {children}
        </ScenarioContext.Provider>
    );
}

export function useScenario() {
    const ctx = useContext(ScenarioContext);
    if (!ctx) throw new Error("useScenario must be used within ScenarioProvider");
    return ctx;
}
