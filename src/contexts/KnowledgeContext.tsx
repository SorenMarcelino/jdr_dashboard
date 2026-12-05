// src/contexts/KnowledgeContext.tsx
"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { useKnowledgeList, type KnowledgeEntrySummary, type KnowledgeType } from "@/lib/game-data";

export type { KnowledgeEntrySummary } from "@/lib/game-data";

type KnowledgeContextType = {
    entries: KnowledgeEntrySummary[];
    /** true tant que la liste n'a jamais été chargée (rien en cache, pas d'erreur). */
    loading: boolean;
    setEntries: (e: KnowledgeEntrySummary[]) => void;
    currentEntryId: string | null;
    selectEntry: (id: string | null) => void;
    addEntry: (entry: KnowledgeEntrySummary) => void;
    removeEntry: (id: string) => void;
    updateEntryMeta: (id: string, patch: Partial<KnowledgeEntrySummary>) => void;
};

const KnowledgeContext = createContext<KnowledgeContextType | null>(null);

const NO_ENTRIES: KnowledgeEntrySummary[] = [];
const LOCAL = { revalidate: false } as const;

/**
 * Entrées de Règles ou de Lore côté MJ. La liste vit dans le cache SWR
 * (src/lib/game-data.ts) : chaque modification (création, suppression, tri,
 * titre…) le met à jour, et revenir sur la page l'affiche tout de suite.
 */
export function KnowledgeProvider({ gameId, type, children }: { gameId: string; type: KnowledgeType; children: ReactNode }) {
    const { data, error, mutate } = useKnowledgeList(gameId, type);
    const [currentEntryId, setCurrentEntryId] = useState<string | null>(null);

    const setEntries = useCallback((e: KnowledgeEntrySummary[]) => void mutate(e, LOCAL), [mutate]);

    const selectEntry = useCallback((id: string | null) => setCurrentEntryId(id), []);

    const addEntry = useCallback(
        (entry: KnowledgeEntrySummary) => void mutate((prev) => [...(prev ?? []), entry], LOCAL),
        [mutate]
    );

    const removeEntry = useCallback(
        (id: string) => {
            void mutate((prev) => (prev ?? []).filter((e) => e._id !== id), LOCAL);
            setCurrentEntryId((prev) => (prev === id ? null : prev));
        },
        [mutate]
    );

    const updateEntryMeta = useCallback(
        (id: string, patch: Partial<KnowledgeEntrySummary>) =>
            void mutate((prev) => (prev ?? []).map((e) => (e._id === id ? { ...e, ...patch } : e)), LOCAL),
        [mutate]
    );

    return (
        <KnowledgeContext.Provider
            value={{
                entries: data ?? NO_ENTRIES,
                loading: data === undefined && !error,
                setEntries,
                currentEntryId,
                selectEntry,
                addEntry,
                removeEntry,
                updateEntryMeta,
            }}
        >
            {children}
        </KnowledgeContext.Provider>
    );
}

export function useKnowledge() {
    const ctx = useContext(KnowledgeContext);
    if (!ctx) throw new Error("useKnowledge must be used within KnowledgeProvider");
    return ctx;
}
