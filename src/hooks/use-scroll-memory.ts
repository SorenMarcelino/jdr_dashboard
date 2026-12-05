"use client";

import { useEffect, type RefObject } from "react";
import { getScrollPosition, rememberScrollPosition } from "@/lib/section-memory";

// Regroupe les écritures pendant un défilement continu.
const SAVE_DELAY_MS = 250;

/**
 * Retient la position de défilement d'un élément (page de scénario, entrée de
 * règles ou de lore) et la rétablit à son retour : le MJ qui vérifie une
 * règle puis revient à son scénario retombe au même endroit.
 *
 * `itemKey` identifie l'élément affiché (`scenario:<pageId>`…) ; `ready`
 * passe à true quand son contenu est posé (la hauteur est alors connue).
 */
export function useScrollMemory(
    ref: RefObject<HTMLElement | null>,
    gameId: string,
    itemKey: string | null,
    ready: boolean
) {
    useEffect(() => {
        const el = ref.current;
        if (!el || !itemKey || !ready) return;

        // Après la mise en page du contenu tout juste posé.
        const frame = requestAnimationFrame(() => {
            el.scrollTop = getScrollPosition(gameId, itemKey);
        });

        // Position lue pendant le défilement : au démontage, l'élément est
        // déjà retiré de la page et sa position vaut 0.
        let lastTop: number | null = null;
        let timer: ReturnType<typeof setTimeout> | null = null;
        const save = () => {
            timer = null;
            if (lastTop !== null) rememberScrollPosition(gameId, itemKey, lastTop);
        };
        const onScroll = () => {
            lastTop = el.scrollTop;
            if (!timer) timer = setTimeout(save, SAVE_DELAY_MS);
        };
        el.addEventListener("scroll", onScroll, { passive: true });

        return () => {
            cancelAnimationFrame(frame);
            el.removeEventListener("scroll", onScroll);
            if (timer) {
                clearTimeout(timer);
                save();
            }
        };
    }, [ref, gameId, itemKey, ready]);
}
