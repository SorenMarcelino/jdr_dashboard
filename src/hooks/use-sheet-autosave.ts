"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDebouncedSave } from "@/hooks/use-debounced-save";
import { createSaveQueue, type Patch, type SaveStatus } from "@/lib/save-queue";

export type SheetSaveOptions = {
    /** Fiche complète, nécessaire pour la créer au premier enregistrement. */
    allValues: Patch;
    /** La page se ferme peut-être : la requête doit lui survivre. */
    keepalive: boolean;
};

/** Enregistre les seuls champs modifiés ; rejette en cas d'échec. */
export type SheetSave = (patch: Patch, options: SheetSaveOptions) => Promise<void>;

const AUTOSAVE_DELAY_MS = 1000;

/**
 * Valeurs d'une fiche de personnage, enregistrées automatiquement peu après la
 * dernière modification. `flush` (à poser sur le onBlur de la fiche) envoie
 * sans attendre ; c'est aussi le cas au démontage et quand la page est masquée
 * ou fermée.
 */
export function useSheetAutosave(initialValues: () => Patch, onSave: SheetSave) {
    const [values, setValues] = useState<Patch>(initialValues);
    const [status, setStatus] = useState<SaveStatus>("idle");
    const valuesRef = useRef(values);
    const keepaliveRef = useRef(false);
    const scheduledRef = useRef(false);
    const failedRef = useRef(false);
    const onSaveRef = useRef(onSave);
    onSaveRef.current = onSave;

    const [queue] = useState(() =>
        createSaveQueue(
            (patch) =>
                onSaveRef.current(patch, { allValues: valuesRef.current, keepalive: keepaliveRef.current }),
            (next) => {
                failedRef.current = next === "error";
                // Une saisie plus récente attend encore son envoi.
                setStatus(next === "saved" && scheduledRef.current ? "saving" : next);
            }
        )
    );

    const { schedule, flush } = useDebouncedSave<Patch>((_docId, patch) => {
        scheduledRef.current = false;
        return queue.push(patch);
    }, AUTOSAVE_DELAY_MS);

    const set = useCallback(
        (id: string, value: unknown) => {
            valuesRef.current = { ...valuesRef.current, [id]: value };
            setValues(valuesRef.current);
            setStatus("saving");
            scheduledRef.current = true;
            schedule("sheet", { [id]: value });
        },
        [schedule]
    );

    const retry = useCallback(() => {
        flush();
        void queue.flush();
    }, [flush, queue]);

    // Dernière tentative au démontage pour ce qui avait échoué.
    useEffect(() => retry, [retry]);

    useEffect(() => {
        const onLeave = () => {
            keepaliveRef.current = true;
            retry();
            keepaliveRef.current = false;
        };
        const onVisibilityChange = () => {
            if (document.visibilityState === "hidden") onLeave();
        };
        // Le navigateur demande confirmation si un enregistrement a échoué.
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            if (failedRef.current) e.preventDefault();
        };
        document.addEventListener("visibilitychange", onVisibilityChange);
        window.addEventListener("pagehide", onLeave);
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => {
            document.removeEventListener("visibilitychange", onVisibilityChange);
            window.removeEventListener("pagehide", onLeave);
            window.removeEventListener("beforeunload", onBeforeUnload);
        };
    }, [retry]);

    return { values, set, status, flush, retry };
}
