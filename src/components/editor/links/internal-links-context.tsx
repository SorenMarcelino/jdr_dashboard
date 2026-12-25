"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useLinkTargets } from "@/lib/game-data";
import { saveDeparturePosition, setPendingPosition } from "@/lib/doc-navigation";
import { findLinkTarget, linkHref, type LinkTarget } from "@/lib/internal-links";

const NOTICE_DURATION_MS = 4000;

type InternalLinksValue = {
    /** Suit un lien ; `scroller` : zone de lecture quittée, pour y revenir au même endroit. */
    follow: (target: LinkTarget, scroller: HTMLElement | null) => Promise<void>;
    notifyMissing: () => void;
};

const InternalLinksContext = createContext<InternalLinksValue | null>(null);

/** Navigation par liens internes d'une section (Scénario, Règles, Lore). */
export function InternalLinksProvider({ gameId, isMJ, children }: { gameId: string; isMJ: boolean; children: ReactNode }) {
    const router = useRouter();
    const t = useTranslations("richText.links");
    const [notice, setNotice] = useState(false);
    // Un joueur ne reçoit que des liens qu'il peut suivre : rien à vérifier.
    const { data: index, mutate } = useLinkTargets(isMJ ? gameId : null);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(false), NOTICE_DURATION_MS);
        return () => clearTimeout(timer);
    }, [notice]);

    const notifyMissing = useCallback(() => setNotice(true), []);

    const follow = useCallback(
        async (target: LinkTarget, scroller: HTMLElement | null) => {
            if (index && !findLinkTarget(index, target)) {
                // Peut-être créée depuis le dernier chargement.
                const fresh = await mutate().catch(() => undefined);
                if (fresh && !findLinkTarget(fresh, target)) return notifyMissing();
            }
            const href = linkHref(gameId, target);
            if (scroller) saveDeparturePosition(scroller.scrollTop);
            // Même section : l'URL suffit, la page affichée la suit.
            const samePath = new URL(href, window.location.origin).pathname === window.location.pathname;
            if (samePath) window.history.pushState(null, "", href);
            else router.push(href, { scroll: false });
            setPendingPosition({ docId: target.targetId, headingId: target.headingId, top: null });
        },
        [index, mutate, notifyMissing, gameId, router]
    );

    const value = useMemo(() => ({ follow, notifyMissing }), [follow, notifyMissing]);

    return (
        <InternalLinksContext.Provider value={value}>
            {children}
            <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
                {notice && (
                    <p className="rounded-md border bg-background px-4 py-2 text-sm shadow-lg">{t("notFound")}</p>
                )}
            </div>
        </InternalLinksContext.Provider>
    );
}

export function useInternalLinks(): InternalLinksValue {
    const ctx = useContext(InternalLinksContext);
    if (!ctx) throw new Error("useInternalLinks must be used within InternalLinksProvider");
    return ctx;
}

type UrlDocumentOptions = {
    param: "page" | "entry";
    /** La liste des documents est chargée. */
    ready: boolean;
    items: { _id: string }[];
    currentId: string | null;
    select: (id: string) => void;
};

/**
 * Accorde le document affiché et l'URL (`?page=…`, `?entry=…`) : un lien suivi
 * ou « Précédent » change l'URL, qui choisit le document ; un choix dans la
 * barre latérale met l'URL à jour sans ajouter d'étape à l'historique.
 */
export function useUrlDocument({ param, ready, items, currentId, select }: UrlDocumentOptions) {
    const urlId = useSearchParams().get(param);
    const { notifyMissing } = useInternalLinks();
    const handledUrlIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!ready) return;
        if (urlId && urlId !== handledUrlIdRef.current) {
            handledUrlIdRef.current = urlId;
            if (urlId === currentId) return;
            if (items.some((item) => item._id === urlId)) return select(urlId);
            notifyMissing();
        }
        if (currentId && currentId !== urlId) {
            handledUrlIdRef.current = currentId;
            window.history.replaceState(null, "", `${window.location.pathname}?${param}=${currentId}`);
        }
    }, [ready, urlId, currentId, items, select, param, notifyMissing]);
}
