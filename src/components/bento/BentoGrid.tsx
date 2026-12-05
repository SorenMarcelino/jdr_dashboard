"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { GridLayout, type Layout, type LayoutItem } from "react-grid-layout";
import { DetachedWindowPortal, openDetachedWindow, type DetachedWindow } from "@/hooks/use-detached-window";
import { useTranslations } from "next-intl";
import { useGameSkin } from "@/themes/game-skin-context";

type BentoItem = {
    id: string;
    title: string;
    defaultLayout: Omit<LayoutItem, "i">;
    content: React.ReactNode;
    headerRight?: React.ReactNode;
};

type Props = {
    items: BentoItem[];
    storageKey?: string;
};

const COLS = 12;
const MARGIN: [number, number] = [8, 8];

/** Mêmes widgets aux mêmes positions et tailles (l'ordre est ignoré). */
function sameGeometry(a: readonly LayoutItem[], b: readonly LayoutItem[]) {
    if (a.length !== b.length) return false;
    const byId = new Map(a.map((l) => [l.i, l]));
    return b.every((l) => {
        const o = byId.get(l.i);
        return !!o && o.x === l.x && o.y === l.y && o.w === l.w && o.h === l.h;
    });
}

function BentoWidgetShell({
    title,
    headerRight,
    onDetach,
    children,
}: {
    title: string;
    headerRight?: React.ReactNode;
    onDetach?: () => void;
    children: React.ReactNode;
}) {
    const t = useTranslations("bento");

    return (
        <div className="h-full flex flex-col rounded-xl border bg-card shadow-sm overflow-hidden">
            <div className="drag-handle shrink-0 flex items-center justify-between px-3 py-2 border-b bg-muted/40 cursor-grab active:cursor-grabbing select-none">
                <div className="flex items-center gap-2">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-muted-foreground/60">
                        <circle cx="8" cy="6" r="1.5" fill="currentColor"/>
                        <circle cx="16" cy="6" r="1.5" fill="currentColor"/>
                        <circle cx="8" cy="12" r="1.5" fill="currentColor"/>
                        <circle cx="16" cy="12" r="1.5" fill="currentColor"/>
                        <circle cx="8" cy="18" r="1.5" fill="currentColor"/>
                        <circle cx="16" cy="18" r="1.5" fill="currentColor"/>
                    </svg>
                    <span className="text-xs font-medium text-muted-foreground">{title}</span>
                </div>
                <div className="flex items-center gap-1.5">
                    {headerRight && <div>{headerRight}</div>}
                    {onDetach && (
                        <button
                            onClick={onDetach}
                            // Empêche le drag-handle de capter le clic.
                            onMouseDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                            className="p-1 rounded text-muted-foreground/60 hover:text-foreground hover:bg-accent cursor-pointer"
                            title={t("detach")}
                            aria-label={t("detachAria", { title })}
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                                <polyline points="15 3 21 3 21 9"/>
                                <line x1="10" y1="14" x2="21" y2="3"/>
                            </svg>
                        </button>
                    )}
                </div>
            </div>
            <div className="flex-1 overflow-auto min-h-0">
                {children}
            </div>
        </div>
    );
}

export function BentoGrid({ items, storageKey }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
    // Widgets détachés dans une fenêtre navigateur (id → fenêtre) : retirés du
    // grid (qui reflow) et rendus via DetachedWindowPortal. Fermer la fenêtre
    // les réintègre à leur place (leur layout est conservé).
    const [detached, setDetached] = useState<ReadonlyMap<string, DetachedWindow>>(new Map());
    // Dernières fenêtres ouvertes, pour les fermer hors du rendu.
    const detachedRef = useRef(detached);
    useEffect(() => {
        detachedRef.current = detached;
    }, [detached]);
    // Quitter le plateau ferme les fenêtres détachées.
    useEffect(
        () => () => {
            detachedRef.current.forEach(({ popup }) => popup.close());
        },
        []
    );
    // Cadre des widgets : fourni par le skin de l'univers s'il en a un.
    const SkinShell = useGameSkin().WidgetShell;

    // Charger le layout sauvegardé ou utiliser le défaut
    const defaultLayout: LayoutItem[] = items.map((item) => ({
        i: item.id,
        ...item.defaultLayout,
    }));

    const [layout, setLayout] = useState<LayoutItem[]>(() => {
        if (!storageKey || typeof window === "undefined") return defaultLayout;
        try {
            const saved = localStorage.getItem(storageKey);
            if (!saved) return defaultLayout;
            // Réconcilie le layout sauvegardé avec les items actuels : les
            // widgets disparus sont retirés, les nouveaux (ex : ajoutés par
            // une mise à jour de l'app) reçoivent leur layout par défaut.
            const parsed: LayoutItem[] = JSON.parse(saved);
            const ids = new Set(items.map((item) => item.id));
            const kept = parsed.filter((l) => ids.has(l.i));
            const missing = defaultLayout.filter(
                (l) => !kept.some((k) => k.i === l.i)
            );
            return [...kept, ...missing];
        } catch {
            return defaultLayout;
        }
    });

    // Observer la taille du conteneur. Un seul observer pour toute la vie du
    // composant, et aucun setState quand le layout change : sinon chaque
    // onLayoutChange relance une mesure, et GridLayout ↔ BentoGrid bouclent.
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;

        const update = () => {
            const width = el.offsetWidth;
            const height = el.offsetHeight;
            // Conteneur masqué (largeur 0) : on garde la dernière mesure plutôt
            // que de démonter le grid, qui re-émettrait son layout au remontage.
            if (width === 0) return;
            setContainerSize((prev) =>
                prev.width === width && prev.height === height ? prev : { width, height }
            );
        };

        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Adapter la hauteur des lignes à la fenêtre disponible (dérivé, pas d'état)
    const maxRow = Math.max(...layout.map((l) => l.y + l.h), 1);
    const rowHeight = Math.max(
        Math.floor((containerSize.height - MARGIN[1] * (maxRow + 1)) / maxRow),
        40
    );

    // Identifiants des widgets, en chaîne : stable d'un rendu à l'autre alors
    // que `items` est recréé à chaque rendu de la page.
    const itemIds = items.map((item) => item.id).join("\n");

    const handleLayoutChange = useCallback(
        (newLayout: Layout) => {
            // GridLayout peut signaler un layout en retard d'un rendu, qui ne
            // contient pas les widgets actuellement dans la grille (ex : un
            // widget détaché puis réintégré dans le même rendu). L'enregistrer
            // le lui renverrait comme prop : les deux se renverraient alors
            // deux layouts à l'infini (« Maximum update depth exceeded »).
            const docked = itemIds.split("\n").filter((id) => !detached.has(id));
            const reported = new Set(newLayout.map((l) => l.i));
            if (reported.size !== docked.length || !docked.every((id) => reported.has(id))) return;

            // Le grid ne connaît que les widgets visibles : on réinjecte les
            // layouts des widgets détachés pour ne pas les perdre (ni en état
            // ni en localStorage) — ils reprennent leur place au re-dock.
            setLayout((prev) => {
                const detachedEntries = prev.filter((l) => detached.has(l.i));
                const merged = [...newLayout, ...detachedEntries];
                // Rien n'a bougé : on garde la même référence, sinon le cycle
                // GridLayout → onLayoutChange → setLayout → mesure peut boucler.
                if (sameGeometry(prev, merged)) return prev;
                if (storageKey) {
                    localStorage.setItem(storageKey, JSON.stringify(merged));
                }
                return merged;
            });
        },
        [storageKey, detached, itemIds]
    );

    // La fenêtre s'ouvre ici, pendant le clic : hors du geste de
    // l'utilisateur (dans un effet), le navigateur peut la bloquer.
    const detachItem = useCallback((id: string, title: string) => {
        const win = openDetachedWindow({ title });
        // Popup bloquée : le widget reste dans la grille.
        if (!win) return;
        setDetached((prev) => new Map(prev).set(id, win));
    }, []);

    const reattachItem = useCallback((id: string) => {
        // Fenêtre encore ouverte mais vidée (ex : rechargée) : on la ferme.
        const popup = detachedRef.current.get(id)?.popup;
        if (popup && !popup.closed) popup.close();
        setDetached((prev) => {
            if (!prev.has(id)) return prev;
            const next = new Map(prev);
            next.delete(id);
            return next;
        });
    }, []);

    if (containerSize.width === 0) {
        return <div ref={containerRef} className="h-full w-full" />;
    }

    const dockedItems = items.filter((item) => !detached.has(item.id));

    return (
        <div ref={containerRef} className="h-full w-full overflow-auto">
            <GridLayout
                layout={layout.filter((l) => !detached.has(l.i))}
                width={containerSize.width}
                gridConfig={{
                    cols: COLS,
                    rowHeight,
                    margin: MARGIN,
                    containerPadding: [0, 0],
                }}
                dragConfig={{
                    handle: ".drag-handle",
                }}
                resizeConfig={{
                    handles: ["se", "sw", "ne", "nw", "e", "w", "n", "s"],
                }}
                onLayoutChange={handleLayoutChange}
            >
                {dockedItems.map((item) => (
                    <div key={item.id}>
                        {SkinShell ? (
                            <SkinShell
                                id={item.id}
                                index={items.indexOf(item)}
                                title={item.title}
                                headerRight={item.headerRight}
                                onDetach={() => detachItem(item.id, item.title)}
                            >
                                {item.content}
                            </SkinShell>
                        ) : (
                            <BentoWidgetShell
                                title={item.title}
                                headerRight={item.headerRight}
                                onDetach={() => detachItem(item.id, item.title)}
                            >
                                {item.content}
                            </BentoWidgetShell>
                        )}
                    </div>
                ))}
            </GridLayout>

            {/* Widgets détachés : rendus dans leur propre fenêtre navigateur,
                React reste réconcilié depuis la fenêtre parente. */}
            {items.map((item) => {
                const detachedWindow = detached.get(item.id);
                if (!detachedWindow) return null;
                return (
                    <DetachedWindowPortal
                        key={item.id}
                        detachedWindow={detachedWindow}
                        title={item.title}
                        onClose={() => reattachItem(item.id)}
                    >
                        {SkinShell ? (
                            <SkinShell id={item.id} index={items.indexOf(item)} title={item.title} detached>
                                {item.content}
                            </SkinShell>
                        ) : (
                            <div className="h-full bg-background text-foreground overflow-auto">
                                {item.content}
                            </div>
                        )}
                    </DetachedWindowPortal>
                );
            })}
        </div>
    );
}
