import type { ReactNode } from "react";
import { headers } from "next/headers";
import { GameShell } from "@/components/game-shell/game-shell";
import { getGameThemeSchemes } from "@/config/gameThemes";
import { buildGameThemeBootScript } from "@/lib/game-theme-boot";

/**
 * Layout des pages d'une partie : la coquille commune (navbar, fil d'Ariane,
 * onglets, thème, partie, temps réel) reste montée d'une page à l'autre.
 *
 * Le script inline pose le thème retenu de la partie avant le premier
 * affichage d'un rechargement complet (pas de flash de la palette par
 * défaut). Il porte le nonce CSP posé par le middleware, comme celui de
 * next-themes.
 */
export default async function GameLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ gameId: string }>;
}) {
    const { gameId } = await params;
    const nonce = (await headers()).get("x-nonce") ?? undefined;
    const bootScript = buildGameThemeBootScript(gameId, getGameThemeSchemes());

    return (
        <>
            {bootScript && (
                <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: bootScript }} />
            )}
            <GameShell gameId={gameId}>{children}</GameShell>
        </>
    );
}
