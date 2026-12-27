"use client";

import { useState, type ReactNode } from "react";
import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    pointerWithin,
    useDraggable,
    useDroppable,
    useSensor,
    useSensors,
    type CollisionDetection,
    type DragEndEvent,
    type DragMoveEvent,
    type DragOverEvent,
} from "@dnd-kit/core";
import { useCombinedRefs } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PageSummary } from "@/lib/game-data";
import { NO_THEME, groupPagesByTheme, insertionIndex, type ThemeMove } from "@/lib/scenario-themes";

/** Zone de dépôt : une page dans une section, ou la section (`pageId` null). */
type DropData = { theme: string; pageId: string | null; empty?: boolean };
type DragData = { theme: string; page: PageSummary };

// Une page peut figurer dans plusieurs sections : l'identifiant porte les deux.
const dndId = (theme: string, pageId: string | null) => JSON.stringify([theme, pageId]);

// Les lignes priment sur la section qui les contient. Pointeur hors de toute
// zone : pas de dépôt. Au clavier (sans pointeur), la zone la plus proche.
const detectCollision: CollisionDetection = (args) => {
    if (!args.pointerCoordinates) {
        return closestCenter({
            ...args,
            droppableContainers: args.droppableContainers.filter(({ data }) => {
                const drop = data.current as DropData | undefined;
                return Boolean(drop?.pageId || drop?.empty);
            }),
        });
    }
    const hits = pointerWithin(args);
    const rows = hits.filter(({ data }) => (data?.droppableContainer.data.current as DropData | undefined)?.pageId);
    return rows.length > 0 ? rows : hits;
};

type Props = {
    pages: PageSummary[];
    draggable: boolean;
    onMove: (move: ThemeMove) => void;
    renderPage: (page: PageSummary) => ReactNode;
};

/** Sommaire groupé par thème ; glisser une page la change de thème et de place. */
export function ScenarioThemeGroups({ pages, draggable, onMove, renderPage }: Props) {
    const t = useTranslations("scenario.sidebar");
    const [dragged, setDragged] = useState<DragData | null>(null);
    const [target, setTarget] = useState<{ theme: string; index: number } | null>(null);
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
        useSensor(KeyboardSensor)
    );

    if (pages.length === 0) return null;

    const groups = groupPagesByTheme(pages);
    const themeLabel = (theme: string) => (theme === NO_THEME ? t("noTag") : theme);

    if (!draggable) {
        return groups
            .filter((group) => group.pages.length > 0)
            .map((group) => (
                <div key={group.theme} className="mb-3">
                    <SectionTitle>{themeLabel(group.theme)}</SectionTitle>
                    {group.pages.map((page) => (
                        <div key={page._id}>{renderPage(page)}</div>
                    ))}
                </div>
            ));
    }

    const moveFrom = ({ active, over }: DragMoveEvent | DragOverEvent | DragEndEvent): ThemeMove | null => {
        // Ligne disparue pendant le glisser (page supprimée, déplacement
        // annulé) : dnd-kit vide ses données, il n'y a plus rien à déplacer.
        const from = active.data.current as Partial<DragData> | undefined;
        const to = over?.data.current as DropData | undefined;
        const section = groups.find((group) => group.theme === to?.theme);
        if (!from?.page || from.theme === undefined || !over || !to || !section) return null;

        const rect = active.rect.current.translated;
        const after = rect !== null && rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2;
        const pageId = from.page._id;
        const sectionIds = section.pages.map((page) => page._id);
        return { pageId, from: from.theme, to: to.theme, index: insertionIndex(sectionIds, pageId, to.pageId, after) };
    };

    const handleDragMove = (event: DragMoveEvent | DragOverEvent) => {
        const move = moveFrom(event);
        setTarget((prev) => {
            if (!move) return null;
            if (prev?.theme === move.to && prev.index === move.index) return prev;
            return { theme: move.to, index: move.index };
        });
    };

    const reset = () => {
        setDragged(null);
        setTarget(null);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        reset();
        const move = moveFrom(event);
        if (move) onMove(move);
    };

    // Une page qui garde d'autres thèmes n'apparaîtra pas dans « Sans thème » :
    // la section est surlignée, mais sans trait d'insertion.
    const staysElsewhere = target?.theme === NO_THEME && (dragged?.page.tags.length ?? 0) > 1;

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={detectCollision}
            onDragStart={({ active }) => setDragged(active.data.current as DragData)}
            onDragMove={handleDragMove}
            // onDragMove porte encore la zone précédente quand elle vient de changer.
            onDragOver={handleDragMove}
            onDragEnd={handleDragEnd}
            onDragCancel={reset}
        >
            {groups.map(({ theme, pages: sectionPages }) => {
                const isTarget = target?.theme === theme;
                const others = sectionPages.filter((page) => page._id !== dragged?.page._id);
                const lineAt = (page: PageSummary): "before" | "after" | null => {
                    if (!isTarget || staysElsewhere) return null;
                    const position = others.indexOf(page);
                    if (position === -1) return null;
                    if (position === target.index) return "before";
                    return position === others.length - 1 && target.index >= others.length ? "after" : null;
                };
                return (
                    <ThemeSection
                        key={theme}
                        theme={theme}
                        label={themeLabel(theme)}
                        empty={sectionPages.length === 0}
                        isTarget={isTarget}
                    >
                        {sectionPages.map((page) => (
                            <ThemeRow key={page._id} theme={theme} page={page} line={lineAt(page)}>
                                {renderPage(page)}
                            </ThemeRow>
                        ))}
                        {sectionPages.length === 0 && (
                            <p className="mx-2 px-2 py-2 text-[0.6875rem] text-muted-foreground border border-dashed rounded-md">
                                {t("dropToClearTheme")}
                            </p>
                        )}
                    </ThemeSection>
                );
            })}
            <DragOverlay dropAnimation={null}>
                {dragged && (
                    <div className="px-3 py-2 text-sm truncate rounded-md border bg-background/80 shadow-md">
                        {dragged.page.title}
                    </div>
                )}
            </DragOverlay>
        </DndContext>
    );
}

function SectionTitle({ children }: { children: ReactNode }) {
    return (
        <h3 className="px-2 py-1 text-[0.625rem] uppercase tracking-wide text-muted-foreground font-semibold">
            {children}
        </h3>
    );
}

type SectionProps = { theme: string; label: string; empty: boolean; isTarget: boolean; children: ReactNode };

function ThemeSection({ theme, label, empty, isTarget, children }: SectionProps) {
    const data: DropData = { theme, pageId: null, empty };
    const { setNodeRef } = useDroppable({ id: dndId(theme, null), data });

    return (
        <div ref={setNodeRef} className={`mb-3 rounded-md transition-colors ${isTarget ? "bg-primary/5" : ""}`}>
            <SectionTitle>{label}</SectionTitle>
            {children}
        </div>
    );
}

type RowProps = { theme: string; page: PageSummary; line: "before" | "after" | null; children: ReactNode };

function ThemeRow({ theme, page, line, children }: RowProps) {
    const t = useTranslations("scenario.sidebar");
    const id = dndId(theme, page._id);
    const dragData: DragData = { theme, page };
    const dropData: DropData = { theme, pageId: page._id };
    const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({ id, data: dragData });
    const { setNodeRef: setDropRef } = useDroppable({ id, data: dropData });
    const setNodeRef = useCombinedRefs(setDragRef, setDropRef);

    return (
        <div
            ref={setNodeRef}
            className={`relative flex items-center gap-1 ${isDragging ? "opacity-50" : ""}`}
        >
            {/* Au-dessus de DragOverlay (z-index 999), qui le cacherait sinon. */}
            {line && (
                <span
                    aria-hidden
                    className={`absolute z-[1000] inset-x-1 h-0.5 rounded-full bg-primary pointer-events-none ${
                        line === "before" ? "-top-px" : "-bottom-px"
                    }`}
                />
            )}
            <button
                {...attributes}
                {...listeners}
                type="button"
                className="p-1 text-muted-foreground/50 hover:text-muted-foreground cursor-grab active:cursor-grabbing shrink-0"
                title={t("dragHandleTheme")}
            >
                <GripVertical size={14} />
            </button>
            <div className="flex-1 min-w-0">{children}</div>
        </div>
    );
}
