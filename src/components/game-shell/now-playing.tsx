"use client";

import { Music, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSocket } from "@/contexts/SocketContext";
import { useGameShell } from "./game-shell-context";
import { isPlayableMedia, useStage } from "./stage-context";

/**
 * Scène en cours, rappelée hors du plateau (à droite des onglets) : la
 * musique continue pendant qu'on lit les règles, on voit ce qui joue, on peut
 * débloquer le son et, pour le MJ, mettre en pause ou relancer.
 */
export function NowPlaying() {
    const { stage, playback, player } = useStage();
    const { gameId, isMJ } = useGameShell();
    const { controlStage } = useSocket();
    const t = useTranslations("stage");

    const media = stage?.media;
    if (!isPlayableMedia(media)) return null;

    const label = media.title || t(media.kind === "audio" ? "kindAudio" : "kindVideo");
    const Icon = playback.playing ? Volume2 : Music;

    return (
        <div
            role="status"
            aria-label={t("nowPlaying")}
            className="app-now-playing flex min-w-0 items-center gap-2 py-1 text-xs text-muted-foreground"
        >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[14rem] truncate" title={label}>
                {label}
            </span>
            <span className="sr-only">{playback.playing ? t("playing") : t("paused")}</span>
            {player?.blocked && playback.playing && (
                <button
                    type="button"
                    onClick={player.retry}
                    className="shrink-0 rounded-md bg-primary px-2 py-1 font-medium text-primary-foreground hover:opacity-90"
                >
                    {t("enableSound")}
                </button>
            )}
            {isMJ && (
                <button
                    type="button"
                    onClick={() =>
                        controlStage(gameId, playback.playing ? "pause" : "play", player?.el?.currentTime ?? 0)
                    }
                    className="shrink-0 rounded-md border px-2 py-1 text-foreground hover:bg-muted"
                >
                    {playback.playing ? t("pause") : t("play")}
                </button>
            )}
        </div>
    );
}
