"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import axios from "axios";
import { API_URL } from "@/lib/api";
import {
    DEFAULT_READING_PREFERENCES,
    normalizeReadingPreferences,
    readingRootStyle,
    type ReadingPreferences,
} from "@/lib/reading-preferences";

const ENDPOINT = `${API_URL}/api/profile/reading-preferences`;
// Regroupe les clics rapprochés (A+ A+ A+) en une seule requête.
const SAVE_DELAY_MS = 400;

// Store partagé (même principe que use-saved-colors) : un seul GET par
// chargement de page, et tous les composants voient le même réglage. La
// déconnexion recharge la page, ce qui vide le store.
let preferences: ReadingPreferences = DEFAULT_READING_PREFERENCES;
// Dernière valeur confirmée par le serveur, rétablie si un PUT échoue.
let confirmed: ReadingPreferences = DEFAULT_READING_PREFERENCES;
// Passe à true quand le GET initial a réussi : aucun PUT avant, pour ne pas
// écraser les réglages enregistrés avec les valeurs par défaut.
let loaded = false;
let loadPromise: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function setPreferences(next: ReadingPreferences) {
    preferences = next;
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function load() {
    if (!loadPromise) {
        loadPromise = axios
            .get<{ preferences: unknown }>(ENDPOINT)
            .then((res) => {
                confirmed = normalizeReadingPreferences(res.data.preferences);
                loaded = true;
                setPreferences(confirmed);
            })
            // Échec : on réessaiera au prochain montage.
            .catch(() => {
                loadPromise = null;
            });
    }
    return loadPromise;
}

function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
        saveTimer = null;
        const sent = preferences;
        try {
            const res = await axios.put<{ preferences: unknown }>(ENDPOINT, sent);
            confirmed = normalizeReadingPreferences(res.data.preferences);
            // Une autre modification a pu partir entre-temps : on ne revient
            // pas en arrière sur l'affichage.
            if (preferences === sent) setPreferences(confirmed);
        } catch {
            if (preferences === sent) setPreferences(confirmed);
        }
    }, SAVE_DELAY_MS);
}

/** Réglages de lecture du compte, et fonction de mise à jour (optimiste). */
export function useReadingPreferences() {
    const current = useSyncExternalStore(subscribe, () => preferences, () => DEFAULT_READING_PREFERENCES);

    useEffect(() => {
        void load();
    }, []);

    const update = useCallback((patch: Partial<ReadingPreferences>) => {
        void (async () => {
            await load();
            if (!loaded) return;
            setPreferences({ ...preferences, ...patch });
            scheduleSave();
        })();
    }, []);

    const reset = useCallback(() => update(DEFAULT_READING_PREFERENCES), [update]);

    return { preferences: current, update, reset };
}

/**
 * Pose les réglages de lecture sur <html> (variables CSS et attributs lus par
 * les classes `reading-content` et `reading-column` de globals.css) le temps
 * que la page est affichée. Sur <html> plutôt que sur un conteneur pour
 * couvrir aussi les popovers rendus dans un portal.
 */
export function useApplyReadingPreferences() {
    const { preferences: prefs } = useReadingPreferences();

    useEffect(() => {
        const root = document.documentElement;
        const { vars, attrs } = readingRootStyle(prefs);
        for (const [name, value] of Object.entries(vars)) {
            if (value === null) root.style.removeProperty(name);
            else root.style.setProperty(name, value);
        }
        for (const [name, value] of Object.entries(attrs)) {
            if (value === null) root.removeAttribute(name);
            else root.setAttribute(name, value);
        }
        return () => {
            for (const name of Object.keys(vars)) root.style.removeProperty(name);
            for (const name of Object.keys(attrs)) root.removeAttribute(name);
        };
    }, [prefs]);
}
