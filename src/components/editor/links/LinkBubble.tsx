"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Pencil, Unlink } from "lucide-react";
import { useDismiss } from "@/hooks/use-dismiss";
import { useLinkTargets } from "@/lib/game-data";
import { findLinkTarget, type LinkTarget } from "@/lib/internal-links";

type Props = {
    gameId: string;
    target: LinkTarget;
    /** Coin bas gauche du lien, dans la fenêtre. */
    x: number;
    y: number;
    onOpen: () => void;
    onEdit: () => void;
    onRemove: () => void;
    onClose: () => void;
};

const BUTTON_CLASS =
    "flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40";

/** Bulle d'un lien cliqué dans l'éditeur : sa cible, et ce qu'on peut en faire. */
export function LinkBubble({ gameId, target, x, y, onOpen, onEdit, onRemove, onClose }: Props) {
    const t = useTranslations("richText.links");
    const ref = useRef<HTMLDivElement>(null);
    const { data: index } = useLinkTargets(gameId);
    useDismiss(ref, true, onClose);

    // La bulle est fixe dans la fenêtre : elle ne suivrait pas le texte.
    useEffect(() => {
        window.addEventListener("scroll", onClose, true);
        return () => window.removeEventListener("scroll", onClose, true);
    }, [onClose]);

    const found = index ? findLinkTarget(index, target) : undefined;
    const label = found ? [found.title, found.heading].filter(Boolean).join(" › ") : found === null ? t("deleted") : "…";

    return (
        <div
            ref={ref}
            className="fixed z-40 w-max max-w-[20rem] rounded-md border bg-background p-1 shadow-md"
            style={{ left: `min(${x}px, calc(100vw - 21rem))`, top: `min(${y + 4}px, calc(100vh - 5rem))` }}
        >
            <p className="truncate px-2 py-1 text-xs text-muted-foreground">{label}</p>
            <div className="flex items-center">
                <button type="button" className={BUTTON_CLASS} onClick={onOpen} disabled={found === null}>
                    <ArrowUpRight size={13} />
                    {t("open")}
                </button>
                <button type="button" className={BUTTON_CLASS} onClick={onEdit}>
                    <Pencil size={13} />
                    {t("edit")}
                </button>
                <button type="button" className={BUTTON_CLASS} onClick={onRemove}>
                    <Unlink size={13} />
                    {t("remove")}
                </button>
            </div>
        </div>
    );
}
