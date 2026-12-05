"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Sauvegarde automatique différée d'un document (page, entrée) : les
 * modifications rapprochées (titre, contenu…) sont regroupées en un seul
 * envoi, `delayMs` après la dernière.
 *
 * Ce qui attend est envoyé tout de suite si l'on change de document ou si le
 * composant est démonté (changement d'onglet) : rien n'est perdu, et le
 * contenu part vers le document auquel il appartient. Le contenu est donc
 * capturé au moment de la modification, pas à l'envoi.
 */
export function useDebouncedSave<P extends object>(
    save: (docId: string, patch: Partial<P>) => Promise<void> | void,
    delayMs = 1500
) {
    const pendingRef = useRef<{ docId: string; patch: Partial<P> } | null>(null);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const saveRef = useRef(save);
    saveRef.current = save;

    const flush = useCallback(() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = null;
        const pending = pendingRef.current;
        pendingRef.current = null;
        if (pending) void saveRef.current(pending.docId, pending.patch);
    }, []);

    const schedule = useCallback(
        (docId: string, patch: Partial<P>) => {
            if (pendingRef.current && pendingRef.current.docId !== docId) flush();
            pendingRef.current = { docId, patch: { ...pendingRef.current?.patch, ...patch } };
            if (timerRef.current) clearTimeout(timerRef.current);
            timerRef.current = setTimeout(flush, delayMs);
        },
        [flush, delayMs]
    );

    useEffect(() => flush, [flush]);

    return { schedule, flush };
}
