"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useSocket, type StageMedia, type StageState } from "@/contexts/SocketContext";
import { useMediaSync, type StagePlayback } from "@/components/stage/renderers/useMediaSync";

/** Lecteur audio/vidéo de la Scène en cours. */
export type StagePlayer = {
    el: HTMLMediaElement | null;
    /** Lecture bloquée par le navigateur : il faut un geste de l'utilisateur. */
    blocked: boolean;
    retry: () => void;
};

type StageContextValue = {
    stage: StageState | null;
    playback: StagePlayback;
    player: StagePlayer | null;
    /**
     * Ref à poser sur l'emplacement de la vidéo dans le widget Scène : le
     * lecteur y est déplacé tant que le widget est affiché, sans s'arrêter.
     */
    videoSlotRef: (slot: HTMLDivElement | null) => void | (() => void);
};

const IDLE_PLAYBACK: StagePlayback = { playing: false, positionSec: 0, updatedAtServerMs: 0 };

const StageContext = createContext<StageContextValue | null>(null);

export function isPlayableMedia(media: StageMedia | null | undefined): media is StageMedia {
    return media?.kind === "audio" || media?.kind === "video";
}

// Conteneur du lecteur, créé hors de React : on le déplace entre la réserve
// cachée de la coquille et le widget Scène. Un élément média déplacé dans la
// même tâche reste dans le document et ne s'interrompt pas.
function createMediaHost(): HTMLDivElement {
    const host = document.createElement("div");
    host.className = "flex h-full w-full items-center justify-center";
    return host;
}

/**
 * Scène de la partie, tenue par la coquille : l'état diffusé par le MJ et le
 * lecteur audio/vidéo survivent au changement de page. La musique continue
 * pendant qu'on lit les règles ; le widget Scène du plateau n'affiche que
 * l'image, les commandes et la vidéo (qu'il emprunte le temps d'être monté).
 */
export function StageProvider({ gameId, children }: { gameId: string; children: ReactNode }) {
    const { connected, onStageUpdate, onStageControl } = useSocket();
    const [stage, setStage] = useState<StageState | null>(null);
    const [player, setPlayer] = useState<StagePlayer | null>(null);
    const holderRef = useRef<HTMLDivElement>(null);
    const [mediaHost] = useState(() => (typeof document === "undefined" ? null : createMediaHost()));

    // L'état arrive à la connexion (rattrapage à l'entrée dans la salle) puis
    // à chaque diffusion ou commande du MJ.
    useEffect(() => {
        if (!connected) return;
        const offUpdate = onStageUpdate((state) => {
            if (state.gameId === gameId) setStage(state);
        });
        const offControl = onStageControl((control) => {
            if (control.gameId !== gameId) return;
            setStage((prev) =>
                prev?.media
                    ? {
                          ...prev,
                          playback: {
                              playing: control.playing,
                              positionSec: control.positionSec,
                              updatedAtServerMs: control.serverTimeMs,
                          },
                      }
                    : prev
            );
        });
        return () => {
            offUpdate();
            offControl();
        };
    }, [connected, gameId, onStageUpdate, onStageControl]);

    // Le lecteur attend dans la réserve tant qu'aucun widget ne l'emprunte.
    useLayoutEffect(() => {
        if (mediaHost && !mediaHost.parentNode) holderRef.current?.appendChild(mediaHost);
    }, [mediaHost]);

    const videoSlotRef = useCallback(
        (slot: HTMLDivElement | null) => {
            if (!slot || !mediaHost) return;
            slot.appendChild(mediaHost);
            return () => {
                holderRef.current?.appendChild(mediaHost);
            };
        },
        [mediaHost]
    );

    const media = stage?.media ?? null;
    const playback = stage?.playback ?? IDLE_PLAYBACK;

    return (
        <StageContext.Provider value={{ stage, playback, player, videoSlotRef }}>
            {children}
            <div ref={holderRef} hidden />
            {mediaHost &&
                isPlayableMedia(media) &&
                createPortal(
                    <StageMediaElement
                        // Nouveau média : nouvel élément (et nouvelle synchro).
                        key={`${media.kind}:${media.url}`}
                        media={media}
                        playback={playback}
                        onPlayer={setPlayer}
                    />,
                    mediaHost
                )}
        </StageContext.Provider>
    );
}

// Élément <audio>/<video> piloté par le serveur : pas de contrôles natifs, la
// lecture suit les commandes du MJ (via useMediaSync).
function StageMediaElement({
    media,
    playback,
    onPlayer,
}: {
    media: StageMedia;
    playback: StagePlayback;
    onPlayer: (player: StagePlayer | null) => void;
}) {
    const ref = useRef<HTMLMediaElement | null>(null);
    const { blocked, retry } = useMediaSync(ref, playback);
    const t = useTranslations("stage");

    useEffect(() => {
        onPlayer({ el: ref.current, blocked, retry });
    }, [blocked, retry, onPlayer]);

    useEffect(() => () => onPlayer(null), [onPlayer]);

    return media.kind === "audio" ? (
        <audio ref={(el) => void (ref.current = el)} src={media.url} preload="auto" />
    ) : (
        <video
            ref={(el) => void (ref.current = el)}
            src={media.url}
            preload="auto"
            playsInline
            className="max-h-full max-w-full object-contain"
            aria-label={media.title || t("videoAria")}
        />
    );
}

export function useStage() {
    const ctx = useContext(StageContext);
    if (!ctx) throw new Error("useStage doit être utilisé dans StageProvider (coquille de partie)");
    return ctx;
}
