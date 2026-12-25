"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, PenLine, GitBranch, PanelLeftClose, PanelLeft, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { ScenarioProvider, useScenario } from "@/contexts/ScenarioContext";
import { ScenarioSidebar } from "./sidebar/ScenarioSidebar";
import { ScenarioEditor } from "./editor/ScenarioEditor";
import { ScenarioReader } from "./reader/ScenarioReader";
import { ScenarioGraph } from "./graph/ScenarioGraph";
import { NpcManager } from "./editor/npc-manager";
import { useGameShell } from "@/components/game-shell/game-shell-context";
import { resolveSystemId } from "@/lib/system-id";
import { errorStatus } from "@/lib/game-data";
import { ReadingSettingsMenu } from "@/components/reading/reading-settings-menu";
import { useApplyReadingPreferences } from "@/hooks/use-reading-preferences";
import { InternalLinksProvider, useUrlDocument } from "@/components/editor/links/internal-links-context";
import {
    forgetScenario,
    getScenarioPage,
    pickRemembered,
    rememberScenario,
    rememberScenarioPage,
} from "@/lib/section-memory";

type Props = {
    gameId: string;
    scenarioId: string;
};

function WorkspaceContent({ gameId, scenarioId }: Props) {
    const { scenario, pages, loading, error, navigateToPage, mode, setMode, currentPageId } = useScenario();
    const { game } = useGameShell();
    const t = useTranslations("scenario.workspace");
    const [showSidebar, setShowSidebar] = useState(true);
    const [showGraph, setShowGraph] = useState(false);
    const [npcManagerOpen, setNpcManagerOpen] = useState(false);
    const systemId = resolveSystemId(game.characterSheet);

    // Dès que le scénario est là (cache ou premier chargement) : il devient le
    // dernier ouvert (l'onglet Scénarios y ramène), et on reprend la dernière
    // page lue, sinon la page d'entrée.
    const initializedRef = useRef(false);
    useEffect(() => {
        if (!scenario || initializedRef.current) return;
        initializedRef.current = true;
        rememberScenario(gameId, scenarioId);
        const entryId = pickRemembered(
            pages,
            getScenarioPage(gameId, scenarioId),
            scenario.entryPageId || pages[0]?._id
        );
        if (entryId) navigateToPage(entryId);
    }, [scenario, pages, gameId, scenarioId, navigateToPage]);

    useUrlDocument({
        param: "page",
        ready: scenario !== null,
        items: pages,
        currentId: currentPageId,
        select: navigateToPage,
    });

    // Supprimé ou inaccessible : l'onglet Scénarios ne doit plus y mener.
    const status = errorStatus(error);
    useEffect(() => {
        if (status === 404 || status === 403) forgetScenario(gameId, scenarioId);
    }, [status, gameId, scenarioId]);

    useEffect(() => {
        if (currentPageId) rememberScenarioPage(gameId, scenarioId, currentPageId);
    }, [gameId, scenarioId, currentPageId]);

    // Taille, police, largeur… du texte des pages (réglages du compte)
    useApplyReadingPreferences();

    if (loading) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("loading")}</p>
            </div>
        );
    }

    if (!scenario) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">{t("notFound")}</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col min-h-0">
            {/* Top bar */}
            <div className="shrink-0 flex items-center justify-between px-4 py-2 border-b bg-background">
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setShowSidebar(!showSidebar)}
                        className="p-1.5 rounded hover:bg-muted transition-colors"
                        title={showSidebar ? t("hideSidebar") : t("showSidebar")}
                    >
                        {showSidebar ? <PanelLeftClose size={16} /> : <PanelLeft size={16} />}
                    </button>
                    <h1 className="text-sm font-bold">{scenario.title}</h1>
                </div>

                <div className="flex items-center gap-1">
                    <button
                        onClick={() => setMode("edit")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${
                            mode === "edit" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        }`}
                    >
                        <PenLine size={13} />
                        {t("edit")}
                    </button>
                    <button
                        onClick={() => setMode("read")}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${
                            mode === "read" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        }`}
                    >
                        <BookOpen size={13} />
                        {t("read")}
                    </button>
                    <div className="w-px h-5 bg-border mx-1" />
                    <button
                        onClick={() => setShowGraph(!showGraph)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${
                            showGraph ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        }`}
                    >
                        <GitBranch size={13} />
                        {t("map")}
                    </button>
                    <div className="w-px h-5 bg-border mx-1" />
                    <button
                        onClick={() => setNpcManagerOpen(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md hover:bg-muted transition-colors"
                    >
                        <Users size={13} />
                        {t("npc")}
                    </button>
                    <div className="w-px h-5 bg-border mx-1" />
                    <ReadingSettingsMenu />
                </div>
            </div>

            {/* Main content */}
            <div className="flex-1 flex min-h-0">
                {showSidebar && (
                    <ScenarioSidebar gameId={gameId} scenarioId={scenarioId} />
                )}

                {showGraph ? (
                    <div className="flex-1 flex min-h-0">
                        <div className="flex-1 min-h-0">
                            <ScenarioGraph gameId={gameId} scenarioId={scenarioId} />
                        </div>
                    </div>
                ) : mode === "edit" ? (
                    <ScenarioEditor gameId={gameId} scenarioId={scenarioId} />
                ) : (
                    <ScenarioReader gameId={gameId} scenarioId={scenarioId} />
                )}
            </div>

            <NpcManager
                gameId={gameId}
                systemId={systemId}
                open={npcManagerOpen}
                onOpenChange={setNpcManagerOpen}
            />
        </div>
    );
}

/**
 * Espace de travail d'un scénario (MJ). La navbar, le fil d'Ariane (avec le
 * titre du scénario), les onglets et le thème sont posés par la coquille de
 * partie.
 */
export function ScenarioWorkspace({ gameId, scenarioId }: Props) {
    return (
        <ScenarioProvider gameId={gameId} scenarioId={scenarioId}>
            <InternalLinksProvider gameId={gameId} isMJ>
                <WorkspaceContent gameId={gameId} scenarioId={scenarioId} />
            </InternalLinksProvider>
        </ScenarioProvider>
    );
}
