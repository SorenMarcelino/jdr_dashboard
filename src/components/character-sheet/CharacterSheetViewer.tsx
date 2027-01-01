"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useTranslations } from "next-intl";
import { GenericCharacterSheet, Template as SheetTemplate } from "./GenericCharacterSheet";
import { API_URL } from "@/lib/api";
import { sendSheet } from "@/lib/sheet-request";
import type { SheetSave } from "@/hooks/use-sheet-autosave";
import { useGameSkin } from "@/themes/game-skin-context";

type Template = SheetTemplate & {
    systemId: string;
};

type Instance = {
    _id?: string;
    systemId: string;
    values: Record<string, unknown>;
    gameId?: string;
    playerId?: string;
};

type Props = {
    systemId: string;
    gameId: string;
    playerId?: string; // si fourni, le MJ voit la fiche de ce joueur
    isEditable?: boolean;
};

const API = API_URL;

// Enregistrements en cours, par fiche : ils survivent au démontage.
const savesInFlight = new Map<string, Promise<void>>();

/**
 * Charge et enregistre la fiche d'un joueur. Pour changer de joueur, le parent
 * la remonte (`key`) : son état est initialisé une seule fois.
 */

export function CharacterSheetViewer({ systemId, gameId, playerId, isEditable = false }: Props) {
    const [template, setTemplate] = useState<Template | null>(null);
    const [instance, setInstance] = useState<Instance | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const t = useTranslations("characterSheet");
    const Sheet = useGameSkin().CharacterSheet ?? GenericCharacterSheet;

    // Connu dès le premier enregistrement, sans attendre un rendu : l'envoi
    // suivant doit modifier la fiche créée, pas en créer une autre.
    const sheetIdRef = useRef<string | null>(null);
    const savingKey = `${gameId}:${playerId ?? "me"}`;

    const fetchSheet = async (): Promise<Instance | null> => {
        if (!playerId) {
            const { data } = await axios.get(`${API}/games/${gameId}/character-sheets/me`, { withCredentials: true });
            return data.sheet ?? null;
        }
        const { data } = await axios.get(`${API}/games/${gameId}/character-sheets`, { withCredentials: true });
        return (
            data.sheets?.find((s: { playerId: { _id: string } | string | null }) => {
                const pid = s.playerId && typeof s.playerId === "object" ? s.playerId._id : s.playerId;
                return pid === playerId;
            }) ?? null
        );
    };

    useEffect(() => {
        const load = async () => {
            try {
                // Fiche quittée puis rouverte aussitôt (autre joueur, fenêtre
                // détachée) : on attend que ses dernières saisies arrivent.
                await savesInFlight.get(savingKey);
                const [tplRes, sheet] = await Promise.all([
                    axios.get(`${API}/character-sheets/templates/${systemId}`, { withCredentials: true }),
                    fetchSheet(),
                ]);

                if (tplRes.data.success) setTemplate(tplRes.data.template);
                sheetIdRef.current = sheet?._id ?? null;
                setInstance(sheet);
            } catch (err) {
                console.error("Erreur chargement fiche:", err);
                setError(t("loadError"));
            } finally {
                setLoading(false);
            }
        };
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [systemId, gameId, playerId]);

    const save: SheetSave = async (patch, { allValues, keepalive }) => {
        if (!sheetIdRef.current) {
            try {
                const data = await sendSheet<{ sheet: { _id: string } }>(
                    "POST",
                    `${API}/games/${gameId}/character-sheets`,
                    // playerId fourni quand le MJ crée la fiche d'un joueur ;
                    // absent → le serveur crée la fiche de l'utilisateur courant.
                    { systemId, values: allValues, playerId },
                    keepalive
                );
                sheetIdRef.current = data.sheet._id;
                return;
            } catch (err) {
                // 409 : créée entre-temps (par le MJ ou dans un autre onglet).
                // On la complète au lieu de l'écraser.
                if (!axios.isAxiosError(err) || err.response?.status !== 409) throw err;
                const existing = await fetchSheet();
                if (!existing?._id) throw err;
                sheetIdRef.current = existing._id;
            }
        }
        await sendSheet(
            "PUT",
            `${API}/games/${gameId}/character-sheets/${sheetIdRef.current}`,
            { values: patch },
            keepalive
        );
    };

    const handleSave: SheetSave = (patch, options) => {
        const request = save(patch, options);
        const settled = request
            .catch(() => {}) // l'échec est traité par la fiche
            .then(() => {
                if (savesInFlight.get(savingKey) === settled) savesInFlight.delete(savingKey);
            });
        savesInFlight.set(savingKey, settled);
        return request;
    };

    if (loading) return <p className="text-sm text-muted-foreground">{t("loading")}</p>;
    if (error) return <p className="text-sm text-destructive">{error}</p>;
    if (!template) return <p className="text-sm text-muted-foreground">{t("templateNotFound")}</p>;

    return (
        <Sheet
            template={template}
            instance={instance}
            isEditable={isEditable}
            onSave={handleSave}
        />
    );
}
