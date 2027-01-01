"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { CharacterSheetViewer } from "@/components/character-sheet/CharacterSheetViewer";
import { BentoGrid } from "@/components/bento/BentoGrid";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { StagePanel } from "@/components/stage/StagePanel";
import { TarotPanel } from "@/components/tarot/TarotPanel";
import { resolveSystemId } from "@/lib/system-id";
import { SessionHeader } from "@/components/game/session-header";
import { PlayerSelector } from "@/components/game/player-selector";
import { useGameShell } from "@/components/game-shell/game-shell-context";
import { useGameSkin } from "@/themes/game-skin-context";

const DiceScene = dynamic(() => import("@/components/dice/DiceScene").then((m) => m.DiceScene), { ssr: false });

export default function GamePage() {
    // Partie, utilisateur et rôle chargés par la coquille (layout.tsx)
    const { gameId, game, currentUser, isMJ } = useGameShell();
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | undefined>(game.players[0]?._id);
    const t = useTranslations("game.session");

    // Composants propres à l'univers (en-tête, cadres, fiche, chat…)
    const skin = useGameSkin();
    const SkinSessionHeader = skin.SessionHeader ?? SessionHeader;
    const SkinPlayerSelector = skin.PlayerSelector ?? PlayerSelector;
    const selectedPlayer = game.players.find((p) => p._id === selectedPlayerId) ?? null;

    const systemId = resolveSystemId(game.characterSheet);

    // Contenu du panneau fiche selon le rôle
    const sheetContent = isMJ ? (
        game.players.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground p-6 text-center">
                <span className="text-3xl">👥</span>
                <p className="text-sm font-medium">{t("noPlayers")}</p>
                <p className="text-xs">{t("codeLabel")} <span className="font-mono font-bold">{game.inviteCode}</span></p>
            </div>
        ) : selectedPlayer ? (
            <CharacterSheetViewer
                // Une fiche par joueur : ce qui attend d'être enregistré part
                // vers celle du joueur que l'on quitte.
                key={selectedPlayer._id}
                systemId={systemId}
                gameId={gameId}
                playerId={selectedPlayer._id}
                isEditable={true}
            />
        ) : null
    ) : (
        <CharacterSheetViewer
            systemId={systemId}
            gameId={gameId}
            isEditable={true}
        />
    );

    // Header du panneau fiche (MJ : sélecteur de joueur)
    const sheetHeaderRight = isMJ && game.players.length > 0 ? (
        <SkinPlayerSelector
            players={game.players}
            selectedId={selectedPlayer?._id}
            onSelect={setSelectedPlayerId}
        />
    ) : undefined;

    // Univers avec un tarot : la table prend place entre la fiche et la colonne
    // scène / chat.
    const hasTarot = !!skin.TarotTable;

    const bentoItems = [
        {
            id: "sheet",
            title: isMJ
                ? t("sheetTitleFor", { username: selectedPlayer?.username ?? t("selectPlayer") })
                : t("sheetTitleDefault"),
            defaultLayout: { x: 0, y: 0, w: hasTarot ? 5 : 8, h: 10, minW: 3, minH: 4 },
            content: sheetContent,
            headerRight: sheetHeaderRight,
        },
        ...(hasTarot
            ? [{
                id: "tarot",
                title: t("tarotTitle"),
                defaultLayout: { x: 5, y: 0, w: 4, h: 10, minW: 3, minH: 5 },
                content: (
                    <TarotPanel
                        gameId={gameId}
                        isMJ={isMJ}
                        currentUserId={currentUser._id}
                        players={game.players}
                    />
                ),
            }]
            : []),
        {
            id: "stage",
            title: t("stageTitle"),
            defaultLayout: { x: hasTarot ? 9 : 8, y: 0, w: hasTarot ? 3 : 4, h: 5, minW: 2, minH: 3 },
            content: <StagePanel gameId={gameId} isMJ={isMJ} />,
        },
        {
            id: "chat",
            title: t("chatTitle"),
            defaultLayout: { x: hasTarot ? 9 : 8, y: 5, w: hasTarot ? 3 : 4, h: 5, minW: 2, minH: 2 },
            content: (
                <ChatPanel
                    gameId={gameId}
                    currentUserId={currentUser._id}
                    gmUserId={game.createdBy._id}
                    members={[game.createdBy, ...game.players]}
                />
            ),
        },
    ];

    return (
        <>
            {/* Barre de contexte */}
            <SkinSessionHeader game={game} gameId={gameId} isMJ={isMJ} />

            {/* Bento dashboard */}
            <div className="flex-1 overflow-hidden p-3">
                <BentoGrid
                    items={bentoItems}
                    storageKey={`bento-layout-${gameId}-${isMJ ? "mj" : "player"}`}
                />
            </div>

            {/* 3D Dice overlay */}
            <DiceScene gameId={gameId} currentUserId={currentUser._id} />
        </>
    );
}
