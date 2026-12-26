"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { getLastScenario } from "@/lib/section-memory";

export type GameSection = "board" | "scenarios" | "rules" | "lore" | "stats";

type Props = {
    gameId: string;
    current: GameSection;
    /** null tant que le rôle n'est pas connu : l'onglet Scénarios (MJ) attend. */
    isMJ: boolean | null;
    /** Contenu affiché à droite des onglets (ex : Scène en cours). */
    actions?: ReactNode;
};

/**
 * Onglets Partie · Scénarios · Règles · Lore · Statistiques, sous le fil d'Ariane des pages
 * de section : on passe de l'une à l'autre en un clic. Depuis Règles ou Lore,
 * « Scénarios » rouvre le dernier scénario consulté (sinon la liste) ; chaque
 * section rouvre elle-même sa dernière entrée ou page (voir section-memory).
 *
 * Les univers de jeu l'habillent dans leur theme.css via les classes
 * `app-section-tabs` et `app-section-tabs__tab` (`[aria-current="page"]`
 * pour l'onglet courant).
 */
export function SectionTabs({ gameId, current, isMJ, actions }: Props) {
    const t = useTranslations("sectionTabs");
    // Lu après le montage (le localStorage n'existe pas au rendu serveur), et
    // relu à chaque changement de section : la barre reste montée dans la
    // coquille de partie, le dernier scénario ouvert a pu changer.
    const [lastScenario, setLastScenario] = useState<string | null>(null);
    useEffect(() => setLastScenario(getLastScenario(gameId)), [gameId, current]);

    const base = `/game/${gameId}`;
    // Depuis un scénario, l'onglet courant ramène à la liste.
    const scenariosHref =
        current !== "scenarios" && lastScenario ? `${base}/scenario/${lastScenario}` : `${base}/scenario`;

    const tabs: { id: GameSection; href: string; label: string }[] = [
        { id: "board", href: base, label: t("board") },
        ...(isMJ ? [{ id: "scenarios" as const, href: scenariosHref, label: t("scenarios") }] : []),
        { id: "rules", href: `${base}/rules`, label: t("rules") },
        { id: "lore", href: `${base}/lore`, label: t("lore") },
        { id: "stats", href: `${base}/stats`, label: t("stats") },
    ];

    return (
        <nav
            aria-label={t("ariaLabel")}
            className="app-section-tabs flex shrink-0 items-end gap-1 overflow-x-auto border-b bg-background px-4"
        >
            {tabs.map((tab) => {
                const isCurrent = tab.id === current;
                return (
                    <Link
                        key={tab.id}
                        href={tab.href}
                        aria-current={isCurrent ? "page" : undefined}
                        className={cn(
                            "app-section-tabs__tab -mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
                            isCurrent
                                ? "border-primary font-medium text-foreground"
                                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                        )}
                    >
                        {tab.label}
                    </Link>
                );
            })}
            {actions && <div className="ml-auto flex min-w-0 shrink-0 items-center self-center pl-4">{actions}</div>}
        </nav>
    );
}
