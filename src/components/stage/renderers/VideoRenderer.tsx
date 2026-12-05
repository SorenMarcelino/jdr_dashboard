"use client";

import { useTranslations } from "next-intl";
import { useStage } from "@/components/game-shell/stage-context";

// Emplacement de la vidéo diffusée. L'élément <video> est tenu par la
// coquille de partie (StageProvider) et déplacé ici le temps que le widget
// est affiché : quitter le plateau ne coupe pas la lecture (le son continue).
// Lecture commandée par le MJ, pas de contrôles natifs.
export function VideoRenderer() {
    const { player, videoSlotRef } = useStage();
    const t = useTranslations("stage");

    return (
        <div className="relative h-full w-full flex items-center justify-center bg-muted">
            <div ref={videoSlotRef} className="h-full w-full" />
            {player?.blocked && (
                <button
                    onClick={player.retry}
                    className="absolute inset-0 m-auto h-fit w-fit px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
                >
                    {t("playVideo")}
                </button>
            )}
        </div>
    );
}
