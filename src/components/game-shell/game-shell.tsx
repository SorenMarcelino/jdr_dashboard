"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Navbar } from "@/components/navbar";
import { Breadcrumb, type BreadcrumbItem } from "@/components/breadcrumb";
import { SectionTabs, type GameSection } from "@/components/section-tabs";
import { Button } from "@/components/ui/button";
import { ReadingSettingsMenu } from "@/components/reading/reading-settings-menu";
import { SocketProvider, useSocket } from "@/contexts/SocketContext";
import { GameSkinProvider } from "@/themes/game-skin-context";
import { getGameSkin } from "@/themes/registry";
import { getGameTheme } from "@/config/gameThemes";
import { useGameTheme } from "@/hooks/use-game-theme";
import { getRememberedGameTheme, rememberGameTheme } from "@/lib/game-theme-boot";
import { errorStatus, useGame, useProfile, useScenarioDetail } from "@/lib/game-data";
import { toLoadError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { GameShellContext, type GameShellValue } from "./game-shell-context";
import { StageProvider } from "./stage-context";
import { GameChatProvider } from "./chat-context";
import { NowPlaying } from "./now-playing";

/** Section et scénario ouverts, d'après l'URL (/game/<id>/rules…). */
function parseLocation(pathname: string, gameId: string): { section: GameSection; scenarioId: string | null } {
    const base = `/game/${gameId}`;
    const parts = pathname.startsWith(base) ? pathname.slice(base.length).split("/").filter(Boolean) : [];
    switch (parts[0]) {
        case "scenario":
            return { section: "scenarios", scenarioId: parts[1] ?? null };
        case "rules":
            return { section: "rules", scenarioId: null };
        case "lore":
            return { section: "lore", scenarioId: null };
        case "stats":
            return { section: "stats", scenarioId: null };
        default:
            return { section: "board", scenarioId: null };
    }
}

/**
 * Coquille commune aux pages d'une partie (plateau, Scénarios, Règles, Lore, Statistiques),
 * posée par app/game/[gameId]/layout.tsx. Un layout ne se démonte pas quand
 * on navigue entre ses pages : la navbar, le fil d'Ariane, les onglets, le
 * thème, la partie, la connexion temps réel, le chat et la Scène restent en
 * place, seul le contenu change.
 */
export function GameShell({ gameId, children }: { gameId: string; children: ReactNode }) {
    return (
        <SocketProvider>
            <StageProvider gameId={gameId}>
                <GameChatProvider gameId={gameId}>
                    <GameShellFrame gameId={gameId}>{children}</GameShellFrame>
                </GameChatProvider>
            </StageProvider>
        </SocketProvider>
    );
}

function GameShellFrame({ gameId, children }: { gameId: string; children: ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const t = useTranslations("game.session");
    const tb = useTranslations("breadcrumb");
    const tErrors = useTranslations("common.errors");
    const { connected, joinGame, leaveGame } = useSocket();

    const gameQuery = useGame(gameId);
    const profileQuery = useProfile();
    const game = gameQuery.data;
    const currentUser = profileQuery.data;
    const error = gameQuery.error ?? profileQuery.error;
    const status = errorStatus(error);
    const ready = Boolean(game && currentUser);

    // Thème : celui retenu pour cette partie tant qu'elle charge (posé avant
    // le premier affichage), puis celui de son système.
    const [rememberedTheme] = useState(() => getRememberedGameTheme(gameId));
    const theme = game ? getGameTheme(game.characterSheet) : rememberedTheme;
    useGameTheme(theme);
    useEffect(() => {
        if (game) rememberGameTheme(gameId, getGameTheme(game.characterSheet));
    }, [game, gameId]);

    useEffect(() => {
        if (status === 401) router.push("/login");
    }, [status, router]);

    // Une seule entrée dans la salle de la partie, pour toutes les pages : le
    // chat, la Scène et le tarot reçoivent ses événements où qu'on soit.
    useEffect(() => {
        if (!connected || !ready) return;
        joinGame(gameId);
        return () => leaveGame(gameId);
    }, [connected, ready, gameId, joinGame, leaveGame]);

    const { section, scenarioId } = parseLocation(pathname, gameId);
    // Même clé que l'espace de travail du scénario : une seule requête.
    const scenarioQuery = useScenarioDetail(gameId, ready ? scenarioId : null);

    const isMJ = game && currentUser ? game.createdBy._id?.toString() === currentUser._id?.toString() : null;
    const skin = getGameSkin(game?.characterSheet);
    const base = `/game/${gameId}`;

    const crumbs: BreadcrumbItem[] = [{ label: tb("myGames"), href: "/user" }];
    if (section === "board") {
        crumbs.push({ label: game?.name });
    } else {
        crumbs.push({ label: game?.name, href: base });
        if (section === "rules") crumbs.push({ label: tb("rules") });
        if (section === "lore") crumbs.push({ label: tb("lore") });
        if (section === "stats") crumbs.push({ label: tb("stats") });
        if (section === "scenarios" && !scenarioId) crumbs.push({ label: tb("scenarios") });
        if (section === "scenarios" && scenarioId) {
            crumbs.push({ label: tb("scenarios"), href: `${base}/scenario` });
            // Titre en chargement : squelette ; scénario introuvable : rien.
            if (!scenarioQuery.error) crumbs.push({ label: scenarioQuery.data?.scenario.title });
        }
    }
    const breadcrumbActions = section === "rules" || section === "lore" ? <ReadingSettingsMenu /> : undefined;

    // Mémorisée : les pages ne se re-rendent pas à chaque rendu de la coquille.
    const shellValue = useMemo<GameShellValue | null>(
        () => (game && currentUser && isMJ !== null ? { gameId, game, currentUser, isMJ } : null),
        [gameId, game, currentUser, isMJ]
    );

    let body: ReactNode;
    if (shellValue) {
        body = children;
    } else if (error && status !== 401 && status !== 403 && status !== 404) {
        // 429, 5xx, réseau : erreur temporaire, pas une partie absente.
        const retry = () => {
            void gameQuery.mutate();
            void profileQuery.mutate();
        };
        body = (
            <main className="flex flex-1 flex-col items-center justify-center gap-3">
                <p className="text-destructive">{tErrors(toLoadError(error))}</p>
                <Button size="sm" variant="outline" onClick={retry}>
                    {tErrors("retry")}
                </Button>
            </main>
        );
    } else if (error) {
        body = (
            <main className="flex flex-1 items-center justify-center">
                <p className="text-muted-foreground">{t("notFound")}</p>
            </main>
        );
    } else {
        body = (
            <main className="flex flex-1 items-center justify-center">
                <p className="text-muted-foreground">{t("loading")}</p>
            </main>
        );
    }

    return (
        <GameSkinProvider skin={skin}>
            <GameShellContext.Provider value={shellValue}>
                <div
                    className={cn(
                        "flex h-svh flex-col overflow-hidden bg-muted",
                        // Fond propre à l'univers : plateau seulement (rendu inchangé ailleurs).
                        section === "board" && skin.pageClassName
                    )}
                >
                    <Navbar game={game} />
                    <Breadcrumb items={crumbs} actions={breadcrumbActions} />
                    {/* Le plateau a ses propres onglets (en-tête de session de l'univers). */}
                    {section !== "board" && shellValue && (
                        <SectionTabs gameId={gameId} current={section} isMJ={isMJ} actions={<NowPlaying />} />
                    )}
                    <div className="flex min-h-0 flex-1 flex-col">{body}</div>
                </div>
            </GameShellContext.Provider>
        </GameSkinProvider>
    );
}
