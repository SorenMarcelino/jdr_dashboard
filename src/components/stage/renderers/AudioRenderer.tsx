"use client";

import { useTranslations } from "next-intl";
import { useStage } from "@/components/game-shell/stage-context";

type Props = {
    url: string;
    title: string;
};

// Affichage de la piste audio diffusée. L'élément <audio> lui-même est tenu
// par la coquille de partie (StageProvider) : la musique continue quand on
// quitte le plateau. Lecture commandée par le MJ, pas de contrôles natifs.
export function AudioRenderer({ url, title }: Props) {
    const { playback, player } = useStage();
    const t = useTranslations("stage");

    return (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-muted p-4">
            <span className="text-3xl" aria-hidden>
                {playback.playing ? "🔊" : "🎵"}
            </span>
            <p className="text-sm font-medium text-center break-all">{title || url}</p>
            <p className="text-xs text-muted-foreground">
                {playback.playing ? t("playing") : t("paused")}
            </p>
            {player?.blocked && (
                <button
                    onClick={player.retry}
                    className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90"
                >
                    {t("enableSound")}
                </button>
            )}
        </div>
    );
}
