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

/** Élément glissé : une page depuis une section, ou une section (`page` null). */
type DragData = { theme: string; page: PageSummary | null };
/** Zone de dépôt : une page dans une section, ou la section (`pageId` null). */
type DropData = { theme: string; pageId: string | null; empty?: boolean };
/** Endroit visé : parmi les pages de `theme`, ou parmi les thèmes (`theme` null). */
type Target = { theme: string | null; index: number };
type Line = "before" | "after" | null;

// Une page peut figurer dans plusieurs sections : l'identifiant porte les deux.
const dndId = (theme: string, pageId: string | null) => JSON.stringify([theme, pageId]);

// Un thème ne vise que des sections. Pour une page, les lignes priment sur la
// section qui les contient. Pointeur hors de toute zone : pas de dépôt. Au
// clavier (sans pointeur), la zone la plus proche.
const detectCollision: CollisionDetection = (args) => {
    const movesTheme = (args.active.data.current as Partial<DragData> | undefined)?.page === null;
    const isRow = (container: (typeof args.droppableContainers)[number] | undefined) =>
        Boolean((container?.data.current as DropData | undefined)?.pageId);

    if (movesTheme) {
        const sections = { ...args, droppableContainers: args.droppableContainers.filter((c) => !isRow(c)) };
        return args.pointerCoordinates ? pointerWithin(sections) : closestCenter(sections);
    }
    if (!args.pointerCoordinates) {
        return closestCenter({
            ...args,
            droppableContainers: args.droppableContainers.filter(
                (c) => isRow(c) || (c.data.current as DropData | undefined)?.empty
            ),
        });
    }
    const hits = pointerWithin(args);
    const rows = hits.filter(({ data }) => isRow(data?.droppableContainer));
    return rows.length > 0 ? rows : hits;
};

/** Trait à afficher sur `id` pour un dépôt à `index` parmi `others` (sans l'élément glissé). */
function lineOn(id: string, others: string[], index: number): Line {
    const position = others.indexOf(id);
    if (position === -1) return null;
    if (position === index) return "before";
    return position === others.length - 1 && index >= others.length ? "after" : null;
}

type Props = {
    pages: PageSummary[];
    /** Thèmes dans leur ordre d'affichage, sans « Sans thème ». */
    themes: string[];
    draggable: boolean;
    onMovePage: (move: ThemeMove) => void;
    onMoveTheme: (theme: string, index: number) => void;
    renderPage: (page: PageSummary) => ReactNode;
};

/**
 * Sommaire groupé par thème. Glisser une page la change de thème et de place ;
 * glisser le titre d'un thème déplace toute la section.
 */
export function ScenarioThemeGroups({ pages, themes, draggable, onMovePage, onMoveTheme, renderPage }: Props) {
    const t = useTranslations("scenario.sidebar");
    const [dragged, setDragged] = useState<DragData | null>(null);
    const [target, setTarget] = useState<Target | null>(null);
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
        useSensor(KeyboardSensor)
    );

    if (pages.length === 0) return null;

    const groups = groupPagesByTheme(pages, themes);
    const themeLabel = (theme: string) => (theme === NO_THEME ? t("noTag") : theme);

    if (!draggable) {
        return groups
            .filter((group) => group.pages.length > 0)
            .map((group) => (
                <div key={group.theme} className="pb-3">
                    <h3 className={`px-2 py-1 ${TITLE_CLASS}`}>{themeLabel(group.theme)}</h3>
                    {group.pages.map((page) => (
                        <div key={page._id}>{renderPage(page)}</div>
                    ))}
                </div>
            ));
    }

    const targetOf = ({ active, over }: DragMoveEvent | DragOverEvent | DragEndEvent): Target | null => {
        // Élément disparu pendant le glisser (page supprimée, déplacement
        // annulé) : dnd-kit vide ses données, il n'y a plus rien à déplacer.
        const from = active.data.current as Partial<DragData> | undefined;
        const to = over?.data.current as DropData | undefined;
        if (from?.theme === undefined || from.page === undefined || !over || !to) return null;

        const rect = active.rect.current.translated;
        const after = rect !== null && rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2;

        if (from.page === null) {
            // « Sans thème » reste en haut : le survoler vise la première place.
            const index =
                to.theme === NO_THEME ? 0 : insertionIndex(themes, from.theme, to.theme, after);
            return { theme: null, index };
        }
        const section = groups.find((group) => group.theme === to.theme);
        if (!section) return null;
        const sectionIds = section.pages.map((page) => page._id);
        return { theme: to.theme, index: insertionIndex(sectionIds, from.page._id, to.pageId, after) };
    };

    const handleDragMove = (event: DragMoveEvent | DragOverEvent) => {
        const next = targetOf(event);
        setTarget((prev) => (prev && next && prev.theme === next.theme && prev.index === next.index ? prev : next));
    };

    const reset = () => {
        setDragged(null);
        setTarget(null);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        reset();
        const to = targetOf(event);
        if (!to) return;
        const from = event.active.data.current as DragData;
        if (to.theme === null) onMoveTheme(from.theme, to.index);
        else if (from.page) onMovePage({ pageId: from.page._id, from: from.theme, to: to.theme, index: to.index });
    };

    // Une page qui garde d'autres thèmes n'apparaîtra pas dans « Sans thème » :
    // la section est surlignée, mais sans trait d'insertion.
    const staysElsewhere = target?.theme === NO_THEME && (dragged?.page?.tags.length ?? 0) > 1;
    const otherThemes = themes.filter((theme) => theme !== dragged?.theme);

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
                const isTarget = target !== null && target.theme === theme;
                const others = sectionPages.map((page) => page._id).filter((id) => id !== dragged?.page?._id);
                return (
                    <ThemeSection
                        key={theme}
                        theme={theme}
                        label={themeLabel(theme)}
                        empty={sectionPages.length === 0}
                        isTarget={isTarget}
                        line={target?.theme === null ? lineOn(theme, otherThemes, target.index) : null}
                    >
                        {sectionPages.map((page) => (
                            <PageRow
                                key={page._id}
                                theme={theme}
                                page={page}
                                line={isTarget && !staysElsewhere ? lineOn(page._id, others, target.index) : null}
                            >
                                {renderPage(page)}
                            </PageRow>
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
                    <div
                        className={`px-3 truncate rounded-md border bg-background/80 shadow-md ${
                            dragged.page ? "py-2 text-sm" : `py-1 ${TITLE_CLASS}`
                        }`}
                    >
                        {dragged.page?.title ?? dragged.theme}
                    </div>
                )}
            </DragOverlay>
        </DndContext>
    );
}

const TITLE_CLASS = "text-[0.625rem] uppercase tracking-wide text-muted-foreground font-semibold";

/** Trait d'insertion, au-dessus de DragOverlay (z-index 999) qui le cacherait sinon. */
function InsertionLine({ line }: { line: Line }) {
    if (!line) return null;
    return (
        <span
            aria-hidden
            className={`absolute z-[1000] inset-x-1 h-0.5 rounded-full bg-primary pointer-events-none ${
                line === "before" ? "-top-px" : "-bottom-px"
            }`}
        />
    );
}

type DragHandleProps = Pick<ReturnType<typeof useDraggable>, "attributes" | "listeners"> & { title: string };

function DragHandle({ attributes, listeners, title }: DragHandleProps) {
    return (
        <button
            {...attributes}
            {...listeners}
            type="button"
            className="p-1 text-muted-foreground/50 hover:text-muted-foreground cursor-grab active:cursor-grabbing shrink-0"
            title={title}
        >
            <GripVertical size={14} />
        </button>
    );
}

type SectionProps = {
    theme: string;
    label: string;
    empty: boolean;
    isTarget: boolean;
    line: Line;
    children: ReactNode;
};

function ThemeSection({ theme, label, empty, isTarget, line, children }: SectionProps) {
    const t = useTranslations("scenario.sidebar");
    const id = dndId(theme, null);
    const dropData: DropData = { theme, pageId: null, empty };
    const dragData: DragData = { theme, page: null };
    const { setNodeRef: setDropRef } = useDroppable({ id, data: dropData });
    // « Sans thème » reste en haut : pas de poignée.
    const fixed = theme === NO_THEME;
    const {
        attributes,
        listeners,
        setNodeRef: setTitleRef,
        isDragging,
    } = useDraggable({ id, data: dragData, disabled: fixed });

    return (
        <div
            ref={setDropRef}
            className={`relative pb-3 rounded-md transition-colors ${isTarget ? "bg-primary/5" : ""} ${
                isDragging ? "opacity-50" : ""
            }`}
        >
            <InsertionLine line={line} />
            <div ref={setTitleRef} className="flex items-center gap-1">
                {!fixed && <DragHandle attributes={attributes} listeners={listeners} title={t("dragHandleTheme")} />}
                <h3 className={`py-1 min-w-0 break-words ${fixed ? "px-2" : ""} ${TITLE_CLASS}`}>{label}</h3>
            </div>
            {children}
        </div>
    );
}

type RowProps = { theme: string; page: PageSummary; line: Line; children: ReactNode };

function PageRow({ theme, page, line, children }: RowProps) {
    const t = useTranslations("scenario.sidebar");
    const id = dndId(theme, page._id);
    const dragData: DragData = { theme, page };
    const dropData: DropData = { theme, pageId: page._id };
    const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({ id, data: dragData });
    const { setNodeRef: setDropRef } = useDroppable({ id, data: dropData });
    const setNodeRef = useCombinedRefs(setDragRef, setDropRef);

    return (
        <div ref={setNodeRef} className={`relative flex items-center gap-1 ${isDragging ? "opacity-50" : ""}`}>
            <InsertionLine line={line} />
            <DragHandle attributes={attributes} listeners={listeners} title={t("dragHandlePage")} />
            <div className="flex-1 min-w-0">{children}</div>
        </div>
    );
}
