"use client";

import { useEffect, type RefObject } from "react";
import { subscribePendingPosition, takePendingPosition } from "@/lib/doc-navigation";
import { scrollToHeading } from "@/lib/heading-scroll";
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
 *
 * Un lien suivi vers un titre, ou un retour avec « Précédent », prime sur la
 * position retenue (src/lib/doc-navigation.ts).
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

        const docId = itemKey.slice(itemKey.indexOf(":") + 1);
        const goToPending = (smooth: boolean) => {
            const position = takePendingPosition(docId);
            if (!position) return false;
            if (position.top !== null) el.scrollTop = position.top;
            // Titre supprimé depuis : haut de la page.
            else if (!position.headingId || !scrollToHeading(el, position.headingId, smooth)) el.scrollTop = 0;
            return true;
        };

        // Après la mise en page du contenu tout juste posé.
        const frame = requestAnimationFrame(() => {
            if (!goToPending(false)) el.scrollTop = getScrollPosition(gameId, itemKey);
        });
        const unsubscribe = subscribePendingPosition(() => goToPending(true));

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
            unsubscribe();
            el.removeEventListener("scroll", onScroll);
            if (timer) {
                clearTimeout(timer);
                save();
            }
        };
    }, [ref, gameId, itemKey, ready]);
}
