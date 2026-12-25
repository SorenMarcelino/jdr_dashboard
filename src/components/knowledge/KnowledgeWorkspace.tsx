// src/components/knowledge/KnowledgeWorkspace.tsx
"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { KnowledgeProvider, useKnowledge } from "@/contexts/KnowledgeContext";
import { KnowledgeSidebar } from "./sidebar/KnowledgeSidebar";
import { KnowledgeEditor } from "./editor/KnowledgeEditor";
import { KnowledgeReader } from "./reader/KnowledgeReader";
import { useGameShell } from "@/components/game-shell/game-shell-context";
import { useApplyReadingPreferences } from "@/hooks/use-reading-preferences";
import { InternalLinksProvider, useUrlDocument } from "@/components/editor/links/internal-links-context";
import { getKnowledgeEntry, pickRemembered, rememberKnowledgeEntry } from "@/lib/section-memory";

type Props = {
    gameId: string;
    type: "rule" | "lore";
};

function MJWorkspaceContent({ gameId, type }: Props) {
    const { entries, loading, selectEntry, currentEntryId } = useKnowledge();
    const initializedRef = useRef(false);
    const t = useTranslations(`knowledge.${type}`);

    // Reprend la dernière entrée consultée, sinon la première (une fois, dès
    // que la liste est là : cache ou premier chargement).
    useEffect(() => {
        if (loading || initializedRef.current) return;
        initializedRef.current = true;
        const initial = pickRemembered(entries, getKnowledgeEntry(gameId, type), entries[0]?._id);
        if (initial) selectEntry(initial);
    }, [loading, entries, gameId, type, selectEntry]);

    useEffect(() => {
        if (currentEntryId) rememberKnowledgeEntry(gameId, type, currentEntryId);
    }, [gameId, type, currentEntryId]);

    useUrlDocument({ param: "entry", ready: !loading, items: entries, currentId: currentEntryId, select: selectEntry });

    if (loading) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("loading")}</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex min-h-0">
            <KnowledgeSidebar gameId={gameId} type={type} />
            <KnowledgeEditor gameId={gameId} type={type} />
        </div>
    );
}

/**
 * Règles ou Lore d'une partie. La navbar, le fil d'Ariane (avec les réglages
 * de lecture), les onglets et le thème sont posés par la coquille de partie.
 */
export function KnowledgeWorkspace({ gameId, type }: Props) {
    const { isMJ } = useGameShell();
    // Taille, police, largeur… du texte des entrées (réglages du compte)
    useApplyReadingPreferences();

    return (
        <div className="flex-1 flex min-h-0">
            <InternalLinksProvider gameId={gameId} isMJ={isMJ}>
                {isMJ ? (
                    <KnowledgeProvider gameId={gameId} type={type}>
                        <MJWorkspaceContent gameId={gameId} type={type} />
                    </KnowledgeProvider>
                ) : (
                    <KnowledgeReader gameId={gameId} type={type} />
                )}
            </InternalLinksProvider>
        </div>
    );
}
