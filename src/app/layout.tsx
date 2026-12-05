import type { Metadata } from "next";
import { Archivo_Narrow, Atkinson_Hyperlegible, Caveat, Courier_Prime, EB_Garamond, Geist, Geist_Mono, IM_Fell_English_SC, Literata, Old_Standard_TT, Permanent_Marker, Reenie_Beanie, Special_Elite } from "next/font/google";
import { headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";
// Feuilles de style des thèmes de jeu (actives seulement sous data-game-theme)
import "@/themes/magnus_archives/theme.css";
import "@/themes/hydre/theme.css";
import React from "react";
import { Providers } from "@/components/providers";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

// Polices du thème Magnus Archives : pas de préchargement, elles ne sont
// téléchargées que lorsqu'une page thématisée les utilise.
const oldStandard = Old_Standard_TT({
    variable: "--font-old-standard",
    subsets: ["latin"],
    weight: ["400", "700"],
    style: ["normal", "italic"],
    preload: false,
});

const courierPrime = Courier_Prime({
    variable: "--font-courier-prime",
    subsets: ["latin"],
    weight: ["400", "700"],
    style: ["normal", "italic"],
    preload: false,
});

const archivoNarrow = Archivo_Narrow({
    variable: "--font-archivo-narrow",
    subsets: ["latin"],
    weight: ["400", "600", "700"],
    preload: false,
});

// Tarot Magnus : machine à écrire usée, crayon, feutre sur ruban de masquage.
const specialElite = Special_Elite({
    variable: "--font-special-elite",
    subsets: ["latin"],
    weight: "400",
    preload: false,
});

const reenieBeanie = Reenie_Beanie({
    variable: "--font-reenie-beanie",
    subsets: ["latin"],
    weight: "400",
    preload: false,
});

const permanentMarker = Permanent_Marker({
    variable: "--font-permanent-marker",
    subsets: ["latin"],
    weight: "400",
    preload: false,
});

// Polices du thème Hydre (mêmes principes) : capitales victoriennes pour les
// titres, Garamond pour le texte, écriture manuscrite pour les valeurs de fiche.
const imFellSc = IM_Fell_English_SC({
    variable: "--font-im-fell-sc",
    subsets: ["latin"],
    weight: "400",
    preload: false,
});

const ebGaramond = EB_Garamond({
    variable: "--font-eb-garamond",
    subsets: ["latin"],
    weight: ["400", "600", "700"],
    style: ["normal", "italic"],
    preload: false,
});

const caveat = Caveat({
    variable: "--font-caveat",
    subsets: ["latin"],
    weight: ["400", "600"],
    preload: false,
});

// Polices du réglage de lecture (scénarios, règles, lore) : téléchargées
// seulement si l'utilisateur les choisit (cf. src/lib/reading-preferences.ts).
const literata = Literata({
    variable: "--font-literata",
    subsets: ["latin"],
    weight: ["400", "700"],
    style: ["normal", "italic"],
    preload: false,
});

const atkinson = Atkinson_Hyperlegible({
    variable: "--font-atkinson",
    subsets: ["latin"],
    weight: ["400", "700"],
    style: ["normal", "italic"],
    preload: false,
});

export const metadata: Metadata = {
    title: "JDR Dashboard",
    description: "Gestion de parties de jeu de rôle en ligne",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
    // Nonce CSP posé par le middleware ; transmis à next-themes pour que son
    // script inline (anti-flash de thème) soit autorisé par la CSP.
    const nonce = (await headers()).get("x-nonce") ?? undefined;
    const locale = await getLocale();
    const messages = await getMessages();

    return (
        // Variables de police sur <html> : les thèmes de jeu (posés sur <html>)
        // les référencent dans leurs propres variables.
        <html
            lang={locale}
            className={`${geistSans.variable} ${geistMono.variable} ${oldStandard.variable} ${courierPrime.variable} ${archivoNarrow.variable} ${specialElite.variable} ${reenieBeanie.variable} ${permanentMarker.variable} ${imFellSc.variable} ${ebGaramond.variable} ${caveat.variable} ${literata.variable} ${atkinson.variable}`}
            suppressHydrationWarning
        >
            <body className="antialiased">
                <NextIntlClientProvider locale={locale} messages={messages}>
                    <Providers nonce={nonce}>{children}</Providers>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
