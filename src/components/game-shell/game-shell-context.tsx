"use client";

import { createContext, useContext } from "react";
import type { GameData, GameMember } from "@/lib/game-data";

/** Partie ouverte, chargée une fois par la coquille pour toutes ses pages. */
export type GameShellValue = {
    gameId: string;
    game: GameData;
    currentUser: GameMember;
    isMJ: boolean;
};

export const GameShellContext = createContext<GameShellValue | null>(null);

/**
 * Partie et rôle de l'utilisateur, pour les pages sous /game/[gameId]. La
 * coquille n'affiche ses pages qu'une fois la partie chargée : ces valeurs
 * sont toujours présentes.
 */
export function useGameShell(): GameShellValue {
    const ctx = useContext(GameShellContext);
    if (!ctx) throw new Error("useGameShell doit être utilisé dans la coquille de partie (GameShell)");
    return ctx;
}
