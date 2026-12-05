"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { Editor } from "@tiptap/react";
import type { RichContent } from "@/lib/game-data";

type Options<T> = {
    editor: Editor | null;
    /** Document à afficher (page, entrée) ; null : aucun. */
    docId: string | null;
    /** Données du document (cache SWR) ; undefined tant qu'elles manquent. */
    data: T | undefined;
    getContent: (data: T) => RichContent;
    /**
     * Pour un éditeur : false dès que l'utilisateur a modifié le document. Une
     * version plus récente venue du serveur n'écrase alors plus sa saisie.
     */
    isPristine?: () => boolean;
    /** Appelé à chaque contenu posé (`isNewDoc` : changement de document). */
    onApply?: (data: T, isNewDoc: boolean) => void;
    /** Conteneur qui défile : sa position est gardée quand le contenu est rafraîchi. */
    scrollRef?: RefObject<HTMLElement | null>;
};

/**
 * Pose dans un éditeur TipTap le document venu du cache SWR. Le cache est
 * affiché tout de suite ; quand la version rafraîchie arrive, elle remplace le
 * contenu seulement s'il a changé (et, dans un éditeur, si l'utilisateur n'a
 * rien saisi), sans perdre la position de défilement.
 *
 * Retourne l'identifiant du document posé, pour attendre qu'il soit affiché
 * (restauration du défilement).
 */
export function useEditorDocument<T>({ editor, docId, data, getContent, isPristine, onApply, scrollRef }: Options<T>) {
    const appliedRef = useRef<{ id: string; data: T } | null>(null);
    const [appliedId, setAppliedId] = useState<string | null>(null);
    // Rappels lus au moment de l'effet : pas besoin qu'ils soient stables.
    const callbacksRef = useRef({ getContent, isPristine, onApply });
    callbacksRef.current = { getContent, isPristine, onApply };

    useEffect(() => {
        if (!editor || !docId || data === undefined) return;

        // Posé dans une micro-tâche, juste après le cycle de React : les vues
        // React des extensions TipTap appellent flushSync, interdit pendant
        // un rendu (les effets peuvent être exécutés de façon synchrone, par
        // exemple après une mise à jour faite dans un effet de mise en page).
        // Annulé si l'effet est nettoyé entre-temps (autre document, démontage,
        // double exécution du mode strict) : rien n'est alors noté comme posé.
        let cancelled = false;
        queueMicrotask(() => {
            if (cancelled || editor.isDestroyed) return;
            const { getContent: contentOf, isPristine: pristine, onApply: apply } = callbacksRef.current;
            const prev = appliedRef.current;
            const sameDoc = prev?.id === docId;
            if (sameDoc && prev.data === data) return;
            appliedRef.current = { id: docId, data };

            if (sameDoc) {
                // Version rafraîchie du document affiché.
                if (pristine && !pristine()) return;
                const next = contentOf(data);
                if (JSON.stringify(next) === JSON.stringify(contentOf(prev.data))) {
                    apply?.(data, false);
                    return;
                }
            }

            const content = contentOf(data);
            // Le contenu remplacé garde la position de lecture ; un nouveau
            // document laisse la mémoire de défilement la choisir.
            const scroller = sameDoc ? scrollRef?.current : null;
            const top = scroller?.scrollTop ?? 0;
            if (content?.type === "doc") {
                editor.commands.setContent(content, { emitUpdate: false });
            } else {
                editor.commands.clearContent(false);
            }
            if (scroller) scroller.scrollTop = top;
            apply?.(data, !sameDoc);
            if (!sameDoc) setAppliedId(docId);
        });

        return () => {
            cancelled = true;
        };
    }, [editor, docId, data, scrollRef]);

    return appliedId;
}
