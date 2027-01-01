"use client";

import * as React from "react";
import { SWRConfig } from "swr";
import { ThemeProvider } from "@/components/dark-mode-toggle/theme-provider";
import { getGameThemeColorScheme } from "@/config/gameThemes";
import { swrFetcher } from "@/lib/game-data";
import { guardNumberInputsFromWheel } from "@/lib/number-wheel-guard";
// Import à effet de bord : enregistre l'intercepteur axios (refresh token)
// et les valeurs par défaut (withCredentials) au chargement côté client.
import "@/lib/api";

type ForcedTheme = "light" | "dark" | undefined;

// Permet à une page (ex : partie au thème toujours sombre) d'imposer un mode
// à next-themes sans écraser la préférence enregistrée de l'utilisateur.
const SetForcedThemeContext = React.createContext<(theme: ForcedTheme) => void>(() => {});

export function useSetForcedTheme() {
    return React.useContext(SetForcedThemeContext);
}

// Au rechargement d'une page de partie, le script anti-flash de la coquille a
// déjà posé le thème de jeu sur <html>. next-themes doit connaître le mode
// qu'il impose dès son premier rendu : sinon il réapplique la préférence
// (clair, par exemple) le temps que la coquille le lui transmette.
function initialForcedTheme(): ForcedTheme {
    if (typeof document === "undefined") return undefined;
    return getGameThemeColorScheme(document.documentElement.getAttribute("data-game-theme"));
}

// Cache des données (SWR) partagé par toute l'app : revenir sur une page déjà
// vue l'affiche tout de suite, puis la rafraîchit en arrière-plan. Pas de
// rafraîchissement au retour sur l'onglet ni de nouvel essai automatique : le
// rate-limit compte chaque requête. La déconnexion recharge la page, ce qui
// vide le cache.
const SWR_OPTIONS = {
    fetcher: swrFetcher,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
};

export function Providers({
    children,
    nonce,
}: {
    children: React.ReactNode;
    nonce?: string;
}) {
    const [forcedTheme, setForcedTheme] = React.useState<ForcedTheme>(initialForcedTheme);

    React.useEffect(() => guardNumberInputsFromWheel(document), []);

    return (
        <SWRConfig value={SWR_OPTIONS}>
            <SetForcedThemeContext.Provider value={setForcedTheme}>
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                    disableTransitionOnChange
                    forcedTheme={forcedTheme}
                    nonce={nonce}
                >
                    {children}
                </ThemeProvider>
            </SetForcedThemeContext.Provider>
        </SWRConfig>
    );
}
