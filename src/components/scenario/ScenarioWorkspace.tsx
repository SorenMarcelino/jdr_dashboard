"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { BookOpen, PenLine, GitBranch, PanelLeftClose, PanelLeft, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { ScenarioProvider, useScenario } from "@/contexts/ScenarioContext";
import { ScenarioSidebar } from "./sidebar/ScenarioSidebar";
import { ScenarioEditor } from "./editor/ScenarioEditor";
import { ScenarioReader } from "./reader/ScenarioReader";
import { ScenarioGraph } from "./graph/ScenarioGraph";
import { NpcManager } from "./editor/npc-manager";
import { Breadcrumb } from "@/components/breadcrumb";
import { SectionTabs } from "@/components/section-tabs";
import { resolveSystemId } from "@/lib/system-id";
import { getGameTheme } from "@/config/gameThemes";
import { useGameTheme } from "@/hooks/use-game-theme";
import { API_URL } from "@/lib/api";
import { ReadingSettingsMenu } from "@/components/reading/reading-settings-menu";
import { useApplyReadingPreferences } from "@/hooks/use-reading-preferences";
import {
    forgetScenario,
    getScenarioPage,
    pickRemembered,
    rememberScenario,
    rememberScenarioPage,
} from "@/lib/section-memory";

const API = API_URL;

type Props = {
    gameId: string;
    scenarioId: string;
    /** Nom de la partie pour le fil d'Ariane (absent pendant le chargement). */
    gameName?: string;
};

function WorkspaceContent({ gameId, scenarioId, gameName }: Props) {
    const { scenario, setScenario, setPages, navigateToPage, currentPageId, mode, setMode } = useScenario();
    const t = useTranslations("scenario.workspace");
    const tb = useTranslations("breadcrumb");
    const [loading, setLoading] = useState(true);
    const [showSidebar, setShowSidebar] = useState(true);
    const [showGraph, setShowGraph] = useState(false);
    const [npcManagerOpen, setNpcManagerOpen] = useState(false);
    const [systemId, setSystemId] = useState<string | null>(null);

    useEffect(() => {
        Promise.all([
            axios.get(`${API}/games/${gameId}/scenarios/${scenarioId}`, { withCredentials: true }),
            axios.get(`${API}/games/`, { withCredentials: true }),
        ])
            .then(([scenarioRes, gamesRes]) => {
                if (scenarioRes.data.success) {
                    // Dernier scénario ouvert : l'onglet Scénarios y ramène
                    rememberScenario(gameId, scenarioId);
                    setScenario({
                        _id: scenarioRes.data.scenario._id,
                        title: scenarioRes.data.scenario.title,
                        description: scenarioRes.data.scenario.description,
                        entryPageId: scenarioRes.data.scenario.entryPageId,
                        currentPageId: scenarioRes.data.scenario.currentPageId,
                        gameId,
                    });
                    setPages(
                        scenarioRes.data.pages.map((p: { _id: string; title: string; order: number; tags?: string[] }) => ({
                            _id: p._id,
                            title: p.title,
                            order: p.order,
                            tags: p.tags || [],
                        }))
                    );
                    // Reprend la dernière page lue, sinon la page d'entrée
                    const pages: { _id: string }[] = scenarioRes.data.pages || [];
                    const entryId = pickRemembered(
                        pages,
                        getScenarioPage(gameId, scenarioId),
                        scenarioRes.data.scenario.entryPageId || pages[0]?._id
                    );
                    if (entryId) navigateToPage(entryId);
                }
                if (gamesRes.data.success) {
                    const game = gamesRes.data.games?.find((g: { _id: string; characterSheet: string }) => g._id === gameId);
                    if (game) setSystemId(resolveSystemId(game.characterSheet));
                }
            })
            .catch((err) => {
                console.error("Erreur chargement scénario:", err);
                // Supprimé ou inaccessible : l'onglet Scénarios ne doit plus y mener
                if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 403)) {
                    forgetScenario(gameId, scenarioId);
                }
            })
            .finally(() => setLoading(false));
    }, [gameId, scenarioId, setScenario, setPages, navigateToPage]);

    useEffect(() => {
        if (currentPageId) rememberScenarioPage(gameId, scenarioId, currentPageId);
    }, [gameId, scenarioId, currentPageId]);

    // Thème visuel propre au système de jeu (posé sur <html> le temps de l'édition)
    useGameTheme(getGameTheme(systemId));
    // Taille, police, largeur… du texte des pages (réglages du compte)
    useApplyReadingPreferences();

    const breadcrumb = (
        <>
            <Breadcrumb
                items={[
                    { label: tb("myGames"), href: "/user" },
                    { label: gameName, href: `/game/${gameId}` },
                    { label: tb("scenarios"), href: `/game/${gameId}/scenario` },
                    ...(loading || scenario ? [{ label: scenario?.title }] : []),
                ]}
            />
            {/* Les scénarios sont réservés au MJ (le serveur refuse les joueurs) */}
            <SectionTabs gameId={gameId} current="scenarios" isMJ />
        </>
    );

    if (loading) {
        return (
            <>
                {breadcrumb}
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                    <p className="text-sm">{t("loading")}</p>
                </div>
            </>
        );
    }

    if (!scenario) {
        return (
            <>
                {breadcrumb}
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                    <p className="text-sm">{t("notFound")}</p>
                </div>
            </>
        );
    }

    return (
        <div className="flex-1 flex flex-col min-h-0">
            {breadcrumb}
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

export function ScenarioWorkspace({ gameId, scenarioId, gameName }: Props) {
    return (
        <ScenarioProvider>
            <WorkspaceContent gameId={gameId} scenarioId={scenarioId} gameName={gameName} />
        </ScenarioProvider>
    );
}
